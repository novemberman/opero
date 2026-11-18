-- M15-D3 email security: inbound attachment quarantine rows, legal hold, purge markers.

ALTER TABLE "outbound_email_messages"
  ADD COLUMN "retention_until" TIMESTAMP(3),
  ADD COLUMN "legal_hold" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "purged_at" TIMESTAMP(3);

CREATE INDEX "outbound_email_messages_retention_until_purged_at_idx"
  ON "outbound_email_messages"("retention_until", "purged_at");

ALTER TABLE "inbound_email_messages"
  ADD COLUMN "legal_hold" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "purged_at" TIMESTAMP(3);

CREATE INDEX "inbound_email_messages_retention_until_purged_at_idx"
  ON "inbound_email_messages"("retention_until", "purged_at");

CREATE TABLE "inbound_email_attachments" (
  "id" UUID NOT NULL,
  "inbound_email_id" UUID NOT NULL,
  "provider_attachment_id" TEXT,
  "safe_filename" TEXT NOT NULL,
  "content_type" TEXT NOT NULL,
  "size_bytes" INTEGER NOT NULL,
  "content_sha256" TEXT,
  "quarantine_key" TEXT,
  "storage_key" TEXT,
  "scan_status" "InboundEmailScanStatus" NOT NULL DEFAULT 'PENDING',
  "scan_signature" TEXT,
  "rejection_reason" TEXT,
  "purged_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "inbound_email_attachments_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "inbound_email_attachments_inbound_email_id_provider_attachment_id_key"
  ON "inbound_email_attachments"("inbound_email_id", "provider_attachment_id");

CREATE INDEX "inbound_email_attachments_inbound_email_id_scan_status_idx"
  ON "inbound_email_attachments"("inbound_email_id", "scan_status");

ALTER TABLE "inbound_email_attachments"
  ADD CONSTRAINT "inbound_email_attachments_inbound_email_id_fkey"
  FOREIGN KEY ("inbound_email_id") REFERENCES "inbound_email_messages"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
