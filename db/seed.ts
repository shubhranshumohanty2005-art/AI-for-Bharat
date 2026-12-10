import {
  auditLog,
  cases,
  consents,
  helpers,
  officerActions,
  profiles,
  referrals,
  users,
} from "@/db/schema";
import { getDbClient, isPostgresConfigured } from "@/lib/db/client";
import { createSeedDataset } from "@/lib/db/seed-data";

export async function runSeed(): Promise<{
  mode: "postgres" | "memory-demo";
  counts: {
    users: number;
    helpers: number;
    consents: number;
    profiles: number;
    cases: number;
    referrals: number;
    officerActions: number;
    auditLogs: number;
  };
}> {
  const dataset = createSeedDataset();

  if (!isPostgresConfigured()) {
    console.log(
      "[seed] DATABASE_URL is not set; in-memory demo store auto-seeds via createSeedDataset() when DEMO_MODE=true."
    );
    return {
      mode: "memory-demo",
      counts: {
        users: dataset.users.length,
        helpers: dataset.helpers.length,
        consents: dataset.consents.length,
        profiles: dataset.profiles.length,
        cases: dataset.cases.length,
        referrals: dataset.referrals.length,
        officerActions: dataset.officerActions.length,
        auditLogs: dataset.auditLogs.length,
      },
    };
  }

  const db = getDbClient();

  await db.transaction(async (tx) => {
    for (const u of dataset.users) {
      await tx
        .insert(users)
        .values({
          id: u.id,
          role: u.role,
          maskedRef: u.maskedRef,
          preferredLang: u.preferredLang,
          personaRef: u.personaRef,
        })
        .onConflictDoNothing({ target: users.id });
    }

    for (const h of dataset.helpers) {
      await tx
        .insert(helpers)
        .values({
          id: h.id,
          displayLabel: h.displayLabel,
          centreCode: h.centreCode,
          active: h.active,
        })
        .onConflictDoNothing({ target: helpers.id });
    }

    for (const c of dataset.consents) {
      await tx
        .insert(consents)
        .values({
          id: c.id,
          userId: c.userId,
          scopes: c.scopes,
          purpose: c.purpose,
          dataTypes: c.dataTypes,
          fiTypes: c.fiTypes,
          validFrom: new Date(c.validFrom),
          validTo: new Date(c.validTo),
          status: c.status,
          lang: c.lang,
          helperId: c.helperId ?? null,
          withdrawnAt: c.withdrawnAt ? new Date(c.withdrawnAt) : null,
          createdAt: new Date(c.createdAt),
        })
        .onConflictDoNothing({ target: consents.id });
    }

    for (const p of dataset.profiles) {
      await tx
        .insert(profiles)
        .values({
          id: p.id,
          userId: p.userId,
          consentId: p.consentId,
          personaRef: p.personaRef,
          score: p.score,
          band: p.band,
          reasons: p.reasons,
          subScores: p.subScores,
          dataSufficient: p.dataSufficient,
          sourcesUsed: p.sourcesUsed,
          degraded: p.degraded,
          synthetic: p.synthetic,
          expiresAt: new Date(p.expiresAt),
          builtAt: new Date(p.builtAt),
        })
        .onConflictDoNothing({ target: profiles.id });
    }

    for (const item of dataset.cases) {
      await tx
        .insert(cases)
        .values({
          id: item.id,
          userId: item.userId,
          consentId: item.consentId,
          profileId: item.profileId,
          personaRef: item.personaRef,
          lang: item.lang,
          status: item.status,
          userQuery: item.userQuery,
          helperId: item.helperId,
          assistedMode: item.assistedMode,
          explanation: item.explanation,
          aiTier: item.aiTier,
          confidence: item.confidence,
          needsHuman: item.needsHuman,
          escalationReason: item.escalationReason,
          timeline: item.timeline,
          slaDueAt: new Date(item.slaDueAt),
          slaBreached: item.slaBreached,
          createdAt: new Date(item.createdAt),
          updatedAt: new Date(item.updatedAt),
        })
        .onConflictDoNothing({ target: cases.id });
    }

    for (const r of dataset.referrals) {
      await tx
        .insert(referrals)
        .values({
          id: r.id,
          caseId: r.caseId,
          lenderRef: r.lenderRef,
          externalRef: r.externalRef ?? null,
          status: r.status,
          officerId: r.officerId ?? null,
          reason: r.reason ?? null,
          decidedAt: r.decidedAt ? new Date(r.decidedAt) : null,
          createdAt: new Date(r.createdAt),
        })
        .onConflictDoNothing({ target: referrals.id });
    }

    for (const oa of dataset.officerActions) {
      await tx
        .insert(officerActions)
        .values({
          id: oa.id,
          caseId: oa.caseId,
          referralId: oa.referralId,
          officerId: oa.officerId,
          decision: oa.decision,
          reason: oa.reason,
          createdAt: new Date(oa.createdAt),
        })
        .onConflictDoNothing({ target: officerActions.id });
    }

    for (const a of dataset.auditLogs) {
      await tx
        .insert(auditLog)
        .values({
          id: a.id,
          ts: new Date(a.ts),
          actorType: a.actorType,
          actorRef: a.actorRef,
          role: a.role,
          action: a.action,
          caseId: a.caseId ?? null,
          modelTier: a.modelTier,
          confidence: a.confidence ?? null,
          inputHash: a.inputHash ?? null,
          outputSummary: a.outputSummary ?? null,
          metadata: a.metadata ?? {},
        })
        .onConflictDoNothing({ target: auditLog.id });
    }
  });

  return {
    mode: "postgres",
    counts: {
      users: dataset.users.length,
      helpers: dataset.helpers.length,
      consents: dataset.consents.length,
      profiles: dataset.profiles.length,
      cases: dataset.cases.length,
      referrals: dataset.referrals.length,
      officerActions: dataset.officerActions.length,
      auditLogs: dataset.auditLogs.length,
    },
  };
}

const isDirectExecution =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1]?.endsWith("seed.ts");

if (isDirectExecution) {
  runSeed()
    .then((res) => {
      console.log("[seed] Completed:", JSON.stringify(res));
      process.exit(0);
    })
    .catch((err) => {
      console.error("[seed] Failed:", err);
      process.exit(1);
    });
}
