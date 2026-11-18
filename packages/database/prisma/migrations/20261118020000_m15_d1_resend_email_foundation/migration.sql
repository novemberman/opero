-- M15-D1 Resend email foundation: outbound tracking, delivery events, inbound ingestion, suppressions.

CREATE TYPE "OutboundEmailStatus" AS ENUM (
  'QUEUED',
  'SENDING',
  'SENT',
  'DELIVERED',
  'BOUNCED',
  'COMPLAINED',
  'FAILED',
  'SUPPRESSED'
);

CREATE TYPE "InboundEmailRoute" AS ENUM (
  'SUPPORT',
  'BILLING',
  'OPERATIONS',
  'SECURITY',
  'UNKNOWN'
);

CREATE TYPE "InboundEmailScanStatus" AS ENUM (
  'PENDING',
  'CLEAN',
  'INFECTED',
  'SKIPPED',
  'ERROR'
);

CREATE TYPE "EmailSuppressionReason" AS ENUM (
  'HARD_BOUNCE',
  'COMPLAINT',
  'MANUAL'
);

CREATE TABLE "outbound_email_messages" (
  "id" UUID NOT NULL,
  "organization_id" UUID,
  "to_address_normalized" TEXT NOT NULL,
  "from_address" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "template_key" TEXT,
  "idempotency_key" TEXT NOT NULL,
  "status" "OutboundEmailStatus" NOT NULL DEFAULT 'QUEUED',
  "provider_message_id" TEXT,
  "attempt_count" INTEGER NOT NULL DEFAULT 0,
  "last_error_code" TEXT,
  "body_sha256" TEXT NOT NULL,
  "queued_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "sent_at" TIMESTAMP(3),
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "outbound_email_messages_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "outbound_email_messages_idempotency_key_key" ON "outbound_email_messages"("idempotency_key");
CREATE INDEX "outbound_email_messages_organization_id_queued_at_idx" ON "outbound_email_messages"("organization_id", "queued_at");
CREATE INDEX "outbound_email_messages_provider_message_id_idx" ON "outbound_email_messages"("provider_message_id");
CREATE INDEX "outbound_email_messages_status_queued_at_idx" ON "outbound_email_messages"("status", "queued_at");

ALTER TABLE "outbound_email_messages"
  ADD CONSTRAINT "outbound_email_messages_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "email_delivery_events" (
  "id" UUID NOT NULL,
  "outbound_email_id" UUID NOT NULL,
  "provider_event_id" TEXT,
  "event_type" TEXT NOT NULL,
  "payload_redacted" JSONB NOT NULL,
  "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "email_delivery_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "email_delivery_events_provider_event_id_key" ON "email_delivery_events"("provider_event_id");
CREATE INDEX "email_delivery_events_outbound_email_id_occurred_at_idx" ON "email_delivery_events"("outbound_email_id", "occurred_at");

ALTER TABLE "email_delivery_events"
  ADD CONSTRAINT "email_delivery_events_outbound_email_id_fkey"
  FOREIGN KEY ("outbound_email_id") REFERENCES "outbound_email_messages"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "inbound_email_messages" (
  "id" UUID NOT NULL,
  "organization_id" UUID,
  "provider_email_id" TEXT NOT NULL,
  "provider_event_id" TEXT,
  "route" "InboundEmailRoute" NOT NULL,
  "recipient_address" TEXT NOT NULL,
  "from_address" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "has_attachments" BOOLEAN NOT NULL DEFAULT false,
  "attachment_count" INTEGER NOT NULL DEFAULT 0,
  "scan_status" "InboundEmailScanStatus" NOT NULL DEFAULT 'PENDING',
  "metadata" JSONB NOT NULL,
  "retention_until" TIMESTAMP(3),
  "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "inbound_email_messages_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "inbound_email_messages_provider_email_id_key" ON "inbound_email_messages"("provider_email_id");
CREATE UNIQUE INDEX "inbound_email_messages_provider_event_id_key" ON "inbound_email_messages"("provider_event_id");
CREATE INDEX "inbound_email_messages_route_received_at_idx" ON "inbound_email_messages"("route", "received_at");
CREATE INDEX "inbound_email_messages_organization_id_received_at_idx" ON "inbound_email_messages"("organization_id", "received_at");

ALTER TABLE "inbound_email_messages"
  ADD CONSTRAINT "inbound_email_messages_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "email_suppressions" (
  "id" UUID NOT NULL,
  "email_normalized" TEXT NOT NULL,
  "reason" "EmailSuppressionReason" NOT NULL,
  "source_event_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "email_suppressions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "email_suppressions_email_normalized_key" ON "email_suppressions"("email_normalized");
