-- CreditSetu Lite initial schema with append-only audit_log enforcement

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS "users" (
  "id" text PRIMARY KEY NOT NULL,
  "role" text NOT NULL DEFAULT 'user',
  "masked_ref" text NOT NULL,
  "preferred_lang" text NOT NULL DEFAULT 'en',
  "persona_ref" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "helpers" (
  "id" text PRIMARY KEY NOT NULL,
  "display_label" text NOT NULL,
  "centre_code" text NOT NULL,
  "active" boolean NOT NULL DEFAULT true,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "consents" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "scopes" jsonb NOT NULL,
  "purpose" text NOT NULL,
  "data_types" jsonb NOT NULL,
  "fi_types" jsonb NOT NULL,
  "valid_from" timestamptz NOT NULL,
  "valid_to" timestamptz NOT NULL,
  "status" text NOT NULL DEFAULT 'ACTIVE',
  "lang" text NOT NULL DEFAULT 'en',
  "helper_id" text REFERENCES "helpers"("id"),
  "withdrawn_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "consents_user_idx" ON "consents" ("user_id");

CREATE TABLE IF NOT EXISTS "profiles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "consent_id" uuid NOT NULL REFERENCES "consents"("id") ON DELETE CASCADE,
  "persona_ref" text NOT NULL,
  "score" integer,
  "band" text,
  "reasons" jsonb NOT NULL,
  "sub_scores" jsonb NOT NULL,
  "data_sufficient" boolean NOT NULL,
  "sources_used" jsonb NOT NULL,
  "degraded" boolean NOT NULL DEFAULT false,
  "synthetic" boolean NOT NULL DEFAULT true,
  "expires_at" timestamptz NOT NULL,
  "built_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "profiles_user_idx" ON "profiles" ("user_id");

CREATE TABLE IF NOT EXISTS "cases" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "consent_id" uuid REFERENCES "consents"("id"),
  "profile_id" uuid REFERENCES "profiles"("id") ON DELETE SET NULL,
  "persona_ref" text NOT NULL,
  "lang" text NOT NULL DEFAULT 'en',
  "status" text NOT NULL DEFAULT 'SUBMITTED',
  "user_query" text,
  "helper_id" text REFERENCES "helpers"("id"),
  "assisted_mode" boolean NOT NULL DEFAULT false,
  "explanation" jsonb,
  "ai_tier" text NOT NULL DEFAULT 'none',
  "confidence" double precision,
  "needs_human" boolean NOT NULL DEFAULT false,
  "escalation_reason" text,
  "timeline" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "sla_due_at" timestamptz NOT NULL,
  "sla_breached" boolean NOT NULL DEFAULT false,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "cases_user_idx" ON "cases" ("user_id");
CREATE INDEX IF NOT EXISTS "cases_status_idx" ON "cases" ("status");

CREATE TABLE IF NOT EXISTS "referrals" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "case_id" uuid NOT NULL REFERENCES "cases"("id") ON DELETE CASCADE,
  "lender_ref" text NOT NULL,
  "external_ref" text,
  "status" text NOT NULL DEFAULT 'NEEDS_OFFICER',
  "officer_id" text REFERENCES "users"("id"),
  "reason" text,
  "decided_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "referrals_case_idx" ON "referrals" ("case_id");

CREATE TABLE IF NOT EXISTS "officer_actions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "case_id" uuid NOT NULL REFERENCES "cases"("id") ON DELETE CASCADE,
  "referral_id" uuid REFERENCES "referrals"("id"),
  "officer_id" text NOT NULL REFERENCES "users"("id"),
  "decision" text NOT NULL,
  "reason" text NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "officer_actions_case_idx" ON "officer_actions" ("case_id");

CREATE TABLE IF NOT EXISTS "audit_log" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "ts" timestamptz NOT NULL DEFAULT now(),
  "actor_type" text NOT NULL,
  "actor_ref" text NOT NULL,
  "role" text NOT NULL,
  "action" text NOT NULL,
  "case_id" uuid,
  "model_tier" text NOT NULL DEFAULT 'none',
  "confidence" double precision,
  "input_hash" text,
  "output_summary" text,
  "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS "audit_ts_idx" ON "audit_log" ("ts");
CREATE INDEX IF NOT EXISTS "audit_case_idx" ON "audit_log" ("case_id");
CREATE INDEX IF NOT EXISTS "audit_action_idx" ON "audit_log" ("action");

-- Append-only enforcement at DB level
CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only: % is forbidden', TG_OP;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS audit_log_immutable ON "audit_log";
CREATE TRIGGER audit_log_immutable
BEFORE UPDATE OR DELETE ON "audit_log"
FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();

CREATE TABLE IF NOT EXISTS "idempotency_keys" (
  "key" text PRIMARY KEY NOT NULL,
  "route" text NOT NULL,
  "response_hash" text NOT NULL,
  "status_code" integer NOT NULL,
  "response_body" jsonb NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "rate_limits" (
  "bucket_key" text PRIMARY KEY NOT NULL,
  "count" integer NOT NULL DEFAULT 0,
  "window_start" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
