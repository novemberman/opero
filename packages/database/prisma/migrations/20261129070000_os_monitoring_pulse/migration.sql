-- Opero OS Command Center: deterministic monitoring pulse snapshots (no LLM).

CREATE TABLE "os_monitoring_pulses" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "generated_at" TIMESTAMP(3) NOT NULL,
    "tone" TEXT NOT NULL,
    "headline" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "requested_by_user_id" UUID,
    "reason" TEXT NOT NULL DEFAULT 'scheduled',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "os_monitoring_pulses_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "os_monitoring_pulses_organization_id_generated_at_idx" ON "os_monitoring_pulses"("organization_id", "generated_at");

CREATE INDEX "os_monitoring_pulses_organization_id_created_at_idx" ON "os_monitoring_pulses"("organization_id", "created_at");

ALTER TABLE "os_monitoring_pulses" ADD CONSTRAINT "os_monitoring_pulses_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
