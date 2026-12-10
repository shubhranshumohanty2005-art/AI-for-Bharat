import {
  pgTable,
  text,
  timestamp,
  integer,
  boolean,
  jsonb,
  doublePrecision,
  uuid,
  index,
} from "drizzle-orm/pg-core";
import type {
  AiTier,
  AuditAction,
  AuditActorType,
  CaseStatus,
  ConsentScope,
  ConsentStatus,
  Explanation,
  FactorSubScore,
  Lang,
  ProfileReason,
  Role,
  ScoreBand,
  TimelineEntry,
} from "@/lib/contracts";

export const users = pgTable("users", {
  id: text("id").primaryKey(), // Firebase UID or demo user ID
  role: text("role").$type<Role>().notNull().default("user"),
  maskedRef: text("masked_ref").notNull(),
  preferredLang: text("preferred_lang").$type<Lang>().notNull().default("en"),
  personaRef: text("persona_ref"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const helpers = pgTable("helpers", {
  id: text("id").primaryKey(), // Masked or helper badge ID (e.g., CSC-OD-104)
  displayLabel: text("display_label").notNull(),
  centreCode: text("centre_code").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const consents = pgTable(
  "consents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    scopes: jsonb("scopes").$type<ConsentScope[]>().notNull(),
    purpose: text("purpose").notNull(),
    dataTypes: jsonb("data_types").$type<string[]>().notNull(),
    fiTypes: jsonb("fi_types").$type<string[]>().notNull(),
    validFrom: timestamp("valid_from", { withTimezone: true }).notNull(),
    validTo: timestamp("valid_to", { withTimezone: true }).notNull(),
    status: text("status").$type<ConsentStatus>().notNull().default("ACTIVE"),
    lang: text("lang").$type<Lang>().notNull().default("en"),
    helperId: text("helper_id").references(() => helpers.id),
    withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("consents_user_idx").on(table.userId)]
);

export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    consentId: uuid("consent_id")
      .notNull()
      .references(() => consents.id, { onDelete: "cascade" }),
    personaRef: text("persona_ref").notNull(),
    score: integer("score"),
    band: text("band").$type<ScoreBand>(),
    reasons: jsonb("reasons").$type<ProfileReason[]>().notNull(),
    subScores: jsonb("sub_scores").$type<FactorSubScore[]>().notNull(),
    dataSufficient: boolean("data_sufficient").notNull(),
    sourcesUsed: jsonb("sources_used").$type<ConsentScope[]>().notNull(),
    degraded: boolean("degraded").notNull().default(false),
    synthetic: boolean("synthetic").notNull().default(true),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    builtAt: timestamp("built_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("profiles_user_idx").on(table.userId)]
);

export const cases = pgTable(
  "cases",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    consentId: uuid("consent_id").references(() => consents.id),
    profileId: uuid("profile_id").references(() => profiles.id, {
      onDelete: "set null",
    }),
    personaRef: text("persona_ref").notNull(),
    lang: text("lang").$type<Lang>().notNull().default("en"),
    status: text("status").$type<CaseStatus>().notNull().default("SUBMITTED"),
    userQuery: text("user_query"),
    helperId: text("helper_id").references(() => helpers.id),
    assistedMode: boolean("assisted_mode").notNull().default(false),
    explanation: jsonb("explanation").$type<Explanation>(),
    aiTier: text("ai_tier").$type<AiTier | "none">().notNull().default("none"),
    confidence: doublePrecision("confidence"),
    needsHuman: boolean("needs_human").notNull().default(false),
    escalationReason: text("escalation_reason"),
    timeline: jsonb("timeline").$type<TimelineEntry[]>().notNull().default([]),
    slaDueAt: timestamp("sla_due_at", { withTimezone: true }).notNull(),
    slaBreached: boolean("sla_breached").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("cases_user_idx").on(table.userId),
    index("cases_status_idx").on(table.status),
  ]
);

export const referrals = pgTable(
  "referrals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    caseId: uuid("case_id")
      .notNull()
      .references(() => cases.id, { onDelete: "cascade" }),
    lenderRef: text("lender_ref").notNull(),
    externalRef: text("external_ref"),
    status: text("status").$type<CaseStatus>().notNull().default("NEEDS_OFFICER"),
    officerId: text("officer_id").references(() => users.id),
    reason: text("reason"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("referrals_case_idx").on(table.caseId)]
);

export const officerActions = pgTable(
  "officer_actions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    caseId: uuid("case_id")
      .notNull()
      .references(() => cases.id, { onDelete: "cascade" }),
    referralId: uuid("referral_id").references(() => referrals.id),
    officerId: text("officer_id")
      .notNull()
      .references(() => users.id),
    decision: text("decision").$type<"APPROVED" | "REJECTED" | "INFO_REQUESTED">().notNull(),
    reason: text("reason").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("officer_actions_case_idx").on(table.caseId)]
);

// Append-only enforced at DB level by trigger in 0000_init.sql
export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ts: timestamp("ts", { withTimezone: true }).defaultNow().notNull(),
    actorType: text("actor_type").$type<AuditActorType>().notNull(),
    actorRef: text("actor_ref").notNull(), // Always masked
    role: text("role").$type<Role>().notNull(),
    action: text("action").$type<AuditAction>().notNull(),
    caseId: uuid("case_id"),
    modelTier: text("model_tier").$type<AiTier | "none">().notNull().default("none"),
    confidence: doublePrecision("confidence"),
    inputHash: text("input_hash"),
    outputSummary: text("output_summary"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  },
  (table) => [
    index("audit_ts_idx").on(table.ts),
    index("audit_case_idx").on(table.caseId),
    index("audit_action_idx").on(table.action),
  ]
);

export const idempotencyKeys = pgTable("idempotency_keys", {
  key: text("key").primaryKey(),
  route: text("route").notNull(),
  responseHash: text("response_hash").notNull(),
  statusCode: integer("status_code").notNull(),
  responseBody: jsonb("response_body").$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const rateLimits = pgTable("rate_limits", {
  bucketKey: text("bucket_key").primaryKey(),
  count: integer("count").notNull().default(0),
  windowStart: timestamp("window_start", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
