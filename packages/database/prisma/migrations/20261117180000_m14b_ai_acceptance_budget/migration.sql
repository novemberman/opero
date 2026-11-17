-- M14-B: isolated live-AI acceptance provider-call budget ledger (local/rehearsal).
-- Additive only. Default AI_ACCEPTANCE_MODE=false leaves this table unused.

CREATE TABLE "ai_acceptance_provider_calls" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "diagnostic_run_id" UUID NOT NULL,
    "ai_interpretation_run_id" UUID NOT NULL,
    "status" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "estimated_input_tokens" INTEGER NOT NULL,
    "estimated_output_tokens" INTEGER NOT NULL,
    "estimated_cost_micro_usd" INTEGER NOT NULL,
    "actual_input_tokens" INTEGER,
    "actual_output_tokens" INTEGER,
    "actual_cost_micro_usd" INTEGER,
    "error_code" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_acceptance_provider_calls_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ai_acceptance_provider_calls_status_created_at_idx"
  ON "ai_acceptance_provider_calls"("status", "created_at");

CREATE INDEX "ai_acceptance_provider_calls_organization_id_diagnostic_run_id_idx"
  ON "ai_acceptance_provider_calls"("organization_id", "diagnostic_run_id");

CREATE INDEX "ai_acceptance_provider_calls_ai_interpretation_run_id_idx"
  ON "ai_acceptance_provider_calls"("ai_interpretation_run_id");

ALTER TABLE "ai_acceptance_provider_calls"
  ADD CONSTRAINT "ai_acceptance_provider_calls_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
