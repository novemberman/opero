-- Full Opero OS: AI review status, alerts, inbox, entities.

CREATE TYPE "AiInterpretationReviewStatus" AS ENUM ('PENDING_REVIEW', 'ACCEPTED', 'REJECTED');
CREATE TYPE "OsAlertSeverity" AS ENUM ('ATTENTION', 'CRITICAL');
CREATE TYPE "OsInboxItemStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'DONE', 'DISMISSED');
CREATE TYPE "OsInboxItemKind" AS ENUM ('DOCUMENT_REVIEW', 'RECONCILIATION', 'REPORT_APPROVAL', 'AI_REVIEW', 'SUBSCRIPTION', 'ALERT', 'MANUAL');

ALTER TABLE "ai_interpretation_versions"
  ADD COLUMN "review_status" "AiInterpretationReviewStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
  ADD COLUMN "reviewed_at" TIMESTAMP(3),
  ADD COLUMN "reviewed_by_user_id" UUID,
  ADD COLUMN "review_note" TEXT;

CREATE INDEX "ai_interpretation_versions_organization_id_review_status_idx"
  ON "ai_interpretation_versions"("organization_id", "review_status");

ALTER TABLE "ai_interpretation_versions"
  ADD CONSTRAINT "ai_interpretation_versions_reviewed_by_user_id_fkey"
  FOREIGN KEY ("reviewed_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "os_entities" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'NGN',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "os_entities_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "os_entities_organization_id_status_idx" ON "os_entities"("organization_id", "status");
CREATE UNIQUE INDEX "os_entities_organization_id_name_key" ON "os_entities"("organization_id", "name");
ALTER TABLE "os_entities"
  ADD CONSTRAINT "os_entities_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "documents" ADD COLUMN "entity_id" UUID;
CREATE INDEX "documents_organization_id_entity_id_idx" ON "documents"("organization_id", "entity_id");
ALTER TABLE "documents"
  ADD CONSTRAINT "documents_entity_id_fkey"
  FOREIGN KEY ("entity_id") REFERENCES "os_entities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "xray_reports" ADD COLUMN "entity_id" UUID;
CREATE INDEX "xray_reports_organization_id_entity_id_idx" ON "xray_reports"("organization_id", "entity_id");
ALTER TABLE "xray_reports"
  ADD CONSTRAINT "xray_reports_entity_id_fkey"
  FOREIGN KEY ("entity_id") REFERENCES "os_entities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "os_alerts" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "severity" "OsAlertSeverity" NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "payload" JSONB,
    "dedupe_key" TEXT NOT NULL,
    "read_at" TIMESTAMP(3),
    "read_by_user_id" UUID,
    "emailed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "os_alerts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "os_alerts_organization_id_dedupe_key_key" ON "os_alerts"("organization_id", "dedupe_key");
CREATE INDEX "os_alerts_organization_id_created_at_idx" ON "os_alerts"("organization_id", "created_at");
CREATE INDEX "os_alerts_organization_id_read_at_idx" ON "os_alerts"("organization_id", "read_at");
ALTER TABLE "os_alerts"
  ADD CONSTRAINT "os_alerts_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "os_alerts"
  ADD CONSTRAINT "os_alerts_read_by_user_id_fkey"
  FOREIGN KEY ("read_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "os_inbox_items" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "kind" "OsInboxItemKind" NOT NULL,
    "status" "OsInboxItemStatus" NOT NULL DEFAULT 'OPEN',
    "title" TEXT NOT NULL,
    "href" TEXT,
    "source_type" TEXT,
    "source_id" UUID,
    "assignee_user_id" UUID,
    "created_by_user_id" UUID,
    "due_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "os_inbox_items_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "os_inbox_items_organization_id_status_created_at_idx"
  ON "os_inbox_items"("organization_id", "status", "created_at");
CREATE INDEX "os_inbox_items_organization_id_assignee_user_id_status_idx"
  ON "os_inbox_items"("organization_id", "assignee_user_id", "status");
ALTER TABLE "os_inbox_items"
  ADD CONSTRAINT "os_inbox_items_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "os_inbox_items"
  ADD CONSTRAINT "os_inbox_items_assignee_user_id_fkey"
  FOREIGN KEY ("assignee_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "os_inbox_items"
  ADD CONSTRAINT "os_inbox_items_created_by_user_id_fkey"
  FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
