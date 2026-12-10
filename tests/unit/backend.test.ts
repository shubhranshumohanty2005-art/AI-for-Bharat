// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as auditLogger from "@/lib/audit/logger";
import { resetMemoryStore } from "@/lib/db/store";

import { GET as getHealth } from "@/app/api/health/route";
import { POST as postConsent } from "@/app/api/consent/route";
import { POST as postConsentWithdraw } from "@/app/api/consent/withdraw/route";
import { POST as postTranscribe } from "@/app/api/transcribe/route";
import { POST as postProfileBuild } from "@/app/api/profile/build/route";
import { POST as postExplain } from "@/app/api/explain/route";
import { POST as postReferrals } from "@/app/api/referrals/route";
import { GET as getCases } from "@/app/api/cases/route";
import { GET as getCaseById } from "@/app/api/cases/[id]/route";
import { GET as getOfficerQueue } from "@/app/api/officer/queue/route";
import { POST as postOfficerDecision } from "@/app/api/officer/decision/route";
import { GET as getAdminAudit } from "@/app/api/admin/audit/route";
import { POST as postAssistStart } from "@/app/api/assist/start/route";
import { POST as postAssistEnd } from "@/app/api/assist/end/route";

const SEEDED_USER2_CASE_ID = "33333333-3333-4333-8333-333333333302";
const SEEDED_OVERDUE_CASE_ID = "33333333-3333-4333-8333-333333333306";

function makeReq(
  url: string,
  options: {
    method?: string;
    user?: string;
    role?: string;
    cookie?: string;
    ip?: string;
    idempotencyKey?: string;
    body?: unknown;
  } = {}
): Request {
  const headers = new Headers();
  if (options.user) headers.set("x-demo-user", options.user);
  if (options.role) headers.set("x-demo-role", options.role);
  if (options.cookie) headers.set("cookie", options.cookie);
  if (options.ip) headers.set("x-forwarded-for", options.ip);
  if (options.idempotencyKey) headers.set("idempotency-key", options.idempotencyKey);
  if (options.body !== undefined) {
    headers.set("content-type", "application/json");
  }

  return new Request(url, {
    method: options.method ?? (options.body !== undefined ? "POST" : "GET"),
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

describe("CreditSetu Lite Backend APIs (Agent D)", () => {
  const origDemoMode = process.env.DEMO_MODE;
  const origRateLimit = process.env.RATE_LIMIT_PER_MIN;
  const origThreshold = process.env.AI_CONFIDENCE_THRESHOLD;
  const origDbUrl = process.env.DATABASE_URL;

  beforeEach(() => {
    delete process.env.DATABASE_URL;
    process.env.DEMO_MODE = "true";
    process.env.RATE_LIMIT_PER_MIN = "30";
    process.env.AI_CONFIDENCE_THRESHOLD = "0.70";
    resetMemoryStore();
  });

  afterEach(() => {
    process.env.DEMO_MODE = origDemoMode;
    process.env.RATE_LIMIT_PER_MIN = origRateLimit;
    process.env.AI_CONFIDENCE_THRESHOLD = origThreshold;
    if (origDbUrl !== undefined) {
      process.env.DATABASE_URL = origDbUrl;
    } else {
      delete process.env.DATABASE_URL;
    }
  });

  it("P1: consent withdrawal cascades atomically (deletes profiles, closes cases, blocks subsequent calls)", async () => {
    // 1. Create consent + case
    const consentRes = await postConsent(
      makeReq("http://localhost/api/consent", {
        user: "user-demo-1",
        body: {
          scopes: ["upi_summary", "bill_payments"],
          purpose: "Micro-enterprise working capital check",
          lang: "en",
          personaRef: "kirana-lakshmi",
        },
      })
    );
    expect(consentRes.status).toBe(201);
    const consentJson = (await consentRes.json()) as {
      consent: { id: string; status: string };
      caseId: string;
      synthetic: boolean;
    };
    expect(consentJson.synthetic).toBe(true);
    expect(consentJson.consent.status).toBe("ACTIVE");

    const { caseId } = consentJson;
    const consentId = consentJson.consent.id;

    // 2. Build profile
    const profileRes = await postProfileBuild(
      makeReq("http://localhost/api/profile/build", {
        user: "user-demo-1",
        body: { caseId, consentId, personaRef: "kirana-lakshmi" },
      })
    );
    expect(profileRes.status).toBe(200);
    const profileJson = (await profileRes.json()) as {
      profile: { score: number; band: string };
      caseStatus: string;
    };
    expect(profileJson.caseStatus).toBe("PROFILE_BUILT");
    expect(profileJson.profile.score).toBeGreaterThan(0);
    // Data minimisation: no rawTransactions key
    expect("rawTransactions" in profileJson.profile).toBe(false);

    // 3. Withdraw consent
    const withdrawRes = await postConsentWithdraw(
      makeReq("http://localhost/api/consent/withdraw", {
        user: "user-demo-1",
        body: { consentId, caseId, reason: "No longer seeking credit" },
      })
    );
    expect(withdrawRes.status).toBe(200);
    const withdrawJson = (await withdrawRes.json()) as {
      withdrawn: boolean;
      consentId: string;
      closedCaseIds: string[];
      deletedProfilesCount: number;
    };
    expect(withdrawJson.withdrawn).toBe(true);
    expect(withdrawJson.consentId).toBe(consentId);
    expect(withdrawJson.deletedProfilesCount).toBe(1);
    expect(withdrawJson.closedCaseIds).toContain(caseId);

    // 4. Case now WITHDRAWN and profile deleted
    const caseRes = await getCaseById(
      makeReq(`http://localhost/api/cases/${caseId}`, { user: "user-demo-1" }),
      { params: Promise.resolve({ id: caseId }) }
    );
    expect(caseRes.status).toBe(200);
    const caseBody = (await caseRes.json()) as {
      case: { status: string; profile: unknown };
      consent: { status: string };
    };
    expect(caseBody.case.status).toBe("WITHDRAWN");
    expect(caseBody.case.profile).toBeNull();
    expect(caseBody.consent.status).toBe("WITHDRAWN");

    // 5. Subsequent calls on withdrawn consent return 403 CONSENT_WITHDRAWN
    const rebuildRes = await postProfileBuild(
      makeReq("http://localhost/api/profile/build", {
        user: "user-demo-1",
        body: { caseId, consentId, personaRef: "kirana-lakshmi" },
      })
    );
    expect(rebuildRes.status).toBe(403);
    expect(((await rebuildRes.json()) as { code: string }).code).toBe("CONSENT_WITHDRAWN");

    const explainRes = await postExplain(
      makeReq("http://localhost/api/explain", {
        user: "user-demo-1",
        body: { caseId, lang: "en" },
      })
    );
    expect(explainRes.status).toBe(403);
    expect(((await explainRes.json()) as { code: string }).code).toBe("CONSENT_WITHDRAWN");

    const refRes = await postReferrals(
      makeReq("http://localhost/api/referrals", {
        user: "user-demo-1",
        body: { caseId, lenderRef: "GRAMIN-MFI-01" },
      })
    );
    expect(refRes.status).toBe(403);
    expect(((await refRes.json()) as { code: string }).code).toBe("CONSENT_WITHDRAWN");

    // 6. Duplicate withdraw returns 409 CONSENT_ALREADY_WITHDRAWN
    const dupWithdraw = await postConsentWithdraw(
      makeReq("http://localhost/api/consent/withdraw", {
        user: "user-demo-1",
        body: { consentId },
      })
    );
    expect(dupWithdraw.status).toBe(409);
    expect(((await dupWithdraw.json()) as { code: string }).code).toBe(
      "CONSENT_ALREADY_WITHDRAWN"
    );

    // 7. Officer decision on withdrawn case returns 409 CONSENT_WITHDRAWN
    const offRes = await postOfficerDecision(
      makeReq("http://localhost/api/officer/decision", {
        user: "officer-demo-1",
        body: {
          caseId,
          decision: "APPROVED",
          reason: "Attempting decision after user withdrew consent",
        },
      })
    );
    expect(offRes.status).toBe(409);
    expect(((await offRes.json()) as { code: string }).code).toBe("CONSENT_WITHDRAWN");

    // 8. CONSENT_WITHDRAWN audit event exists
    const auditRes = await getAdminAudit(
      makeReq("http://localhost/api/admin/audit?action=CONSENT_WITHDRAWN", {
        user: "admin-demo-1",
      })
    );
    expect(auditRes.status).toBe(200);
    const auditJson = (await auditRes.json()) as {
      events: Array<{ action: string; caseId: string | null }>;
    };
    expect(auditJson.events.some((e) => e.caseId === caseId)).toBe(true);
  });

  it("F9: Idempotency-Key deduplicates mutations and replays original status & body", async () => {
    const key = "123e4567-e89b-12d3-a456-426614174000";
    const beforeRes = await getCases(
      makeReq("http://localhost/api/cases", { user: "user-demo-1" })
    );
    const beforeCount = ((await beforeRes.json()) as { cases: unknown[] }).cases.length;

    const first = await postConsent(
      makeReq("http://localhost/api/consent", {
        user: "user-demo-1",
        idempotencyKey: key,
        body: {
          scopes: ["upi_summary"],
          purpose: "Idempotent consent test",
          lang: "en",
        },
      })
    );
    expect(first.status).toBe(201);
    const firstBody = await first.json();

    const second = await postConsent(
      makeReq("http://localhost/api/consent", {
        user: "user-demo-1",
        idempotencyKey: key,
        body: {
          scopes: ["upi_summary"],
          purpose: "Idempotent consent test",
          lang: "en",
        },
      })
    );
    expect(second.status).toBe(201);
    expect(second.headers.get("x-idempotent-replay")).toBe("true");
    const secondBody = await second.json();
    expect(secondBody).toEqual(firstBody);

    const afterRes = await getCases(
      makeReq("http://localhost/api/cases", { user: "user-demo-1" })
    );
    const afterCount = ((await afterRes.json()) as { cases: unknown[] }).cases.length;
    expect(afterCount).toBe(beforeCount + 1);
  });

  it("RBAC & IDOR: blocks role spoofing, cross-user access, and unauthorized endpoints", async () => {
    // Role bypass attempt via x-demo-role spoofing
    const spoofRes = await getOfficerQueue(
      makeReq("http://localhost/api/officer/queue", {
        user: "user-demo-1",
        role: "officer",
      })
    );
    expect(spoofRes.status).toBe(403);

    // Unknown user
    const unknownRes = await getCases(
      makeReq("http://localhost/api/cases", { user: "attacker-999" })
    );
    expect(unknownRes.status).toBe(401);

    // IDOR: user-demo-1 reading user-demo-2's case
    const idorRes = await getCaseById(
      makeReq(`http://localhost/api/cases/${SEEDED_USER2_CASE_ID}`, {
        user: "user-demo-1",
      }),
      { params: Promise.resolve({ id: SEEDED_USER2_CASE_ID }) }
    );
    expect(idorRes.status).toBe(403);

    // User cannot access officer queue or admin audit
    const userQueueRes = await getOfficerQueue(
      makeReq("http://localhost/api/officer/queue", { user: "user-demo-1" })
    );
    expect(userQueueRes.status).toBe(403);

    const userAuditRes = await getAdminAudit(
      makeReq("http://localhost/api/admin/audit", { user: "user-demo-1" })
    );
    expect(userAuditRes.status).toBe(403);

    // Officer cannot access /api/cases or /api/admin/audit
    const offCasesRes = await getCases(
      makeReq("http://localhost/api/cases", { user: "officer-demo-1" })
    );
    expect(offCasesRes.status).toBe(403);

    const offAuditRes = await getAdminAudit(
      makeReq("http://localhost/api/admin/audit", { user: "officer-demo-1" })
    );
    expect(offAuditRes.status).toBe(403);

    // Admin cannot make officer decisions or view user /api/cases/[id]
    const adminDecisionRes = await postOfficerDecision(
      makeReq("http://localhost/api/officer/decision", {
        user: "admin-demo-1",
        body: {
          caseId: SEEDED_USER2_CASE_ID,
          decision: "APPROVED",
          reason: "Admin attempting to bypass officer role guard",
        },
      })
    );
    expect(adminDecisionRes.status).toBe(403);

    // Cookie auth works for demo session
    const cookieCases = await getCases(
      makeReq("http://localhost/api/cases", {
        cookie: `creditsetu_demo_session=${encodeURIComponent(
          JSON.stringify({ userId: "user-demo-1", role: "user" })
        )}`,
      })
    );
    expect(cookieCases.status).toBe(200);

    // Demo headers rejected when DEMO_MODE=false
    process.env.DEMO_MODE = "false";
    const disabledDemo = await getCases(
      makeReq("http://localhost/api/cases", { user: "user-demo-1" })
    );
    expect(disabledDemo.status).toBe(401);
  });

  it("Officer decision validates min 15 char reason and detects SLA breach (F8)", async () => {
    // Too short reason (< 15 chars)
    const shortRes = await postOfficerDecision(
      makeReq("http://localhost/api/officer/decision", {
        user: "officer-demo-1",
        body: {
          caseId: SEEDED_USER2_CASE_ID,
          decision: "APPROVED",
          reason: "Too short",
        },
      })
    );
    expect(shortRes.status).toBe(400);
    expect(((await shortRes.json()) as { code: string }).code).toBe("VALIDATION_ERROR");

    // Overdue SLA queue filter returns seeded overdue case
    const queueRes = await getOfficerQueue(
      makeReq("http://localhost/api/officer/queue?filter=sla_overdue&sort=priority", {
        user: "officer-demo-1",
      })
    );
    expect(queueRes.status).toBe(200);
    const queueJson = (await queueRes.json()) as {
      cases: Array<{ id: string; slaBreached: boolean }>;
      counts: Record<string, number>;
    };
    expect(queueJson.counts.sla_overdue).toBeGreaterThanOrEqual(1);
    expect(queueJson.cases.some((c) => c.id === SEEDED_OVERDUE_CASE_ID && c.slaBreached)).toBe(
      true
    );

    // Decision on overdue case records OFFICER_APPROVED + SLA_BREACH audit events
    const decisionRes = await postOfficerDecision(
      makeReq("http://localhost/api/officer/decision", {
        user: "officer-demo-1",
        body: {
          caseId: SEEDED_OVERDUE_CASE_ID,
          decision: "APPROVED",
          reason: "Verified tailoring cash-flow and CSC receipts for overdue queue case.",
        },
      })
    );
    expect(decisionRes.status).toBe(200);
    const decisionJson = (await decisionRes.json()) as {
      caseId: string;
      status: string;
      referral: { status: string } | null;
      decidedAt: string;
    };
    expect(decisionJson.status).toBe("APPROVED");
    expect(decisionJson.referral?.status).toBe("APPROVED");

    const auditRes = await getAdminAudit(
      makeReq(`http://localhost/api/admin/audit?caseId=${SEEDED_OVERDUE_CASE_ID}`, {
        user: "admin-demo-1",
      })
    );
    const auditJson = (await auditRes.json()) as {
      events: Array<{ action: string }>;
    };
    const actions = auditJson.events.map((e) => e.action);
    expect(actions).toContain("OFFICER_APPROVED");
    expect(actions).toContain("SLA_BREACH");
  });

  it("Auto-routes low-confidence / insufficient-data explanations to NEEDS_OFFICER", async () => {
    const consentRes = await postConsent(
      makeReq("http://localhost/api/consent", {
        user: "user-demo-3",
        body: {
          scopes: ["upi_summary"],
          purpose: "Thin file credit readiness",
          lang: "or",
          personaRef: "thin-file-meera",
        },
      })
    );
    const { consent, caseId } = (await consentRes.json()) as {
      consent: { id: string };
      caseId: string;
    };

    await postProfileBuild(
      makeReq("http://localhost/api/profile/build", {
        user: "user-demo-3",
        body: { caseId, consentId: consent.id, personaRef: "thin-file-meera" },
      })
    );

    const explainRes = await postExplain(
      makeReq("http://localhost/api/explain", {
        user: "user-demo-3",
        body: { caseId, lang: "or", simulate: "both_fail" },
      })
    );
    expect(explainRes.status).toBe(200);
    const explainJson = (await explainRes.json()) as {
      escalated: boolean;
      caseStatus: string;
      explanation: { tier: string; confidence: number };
    };
    expect(explainJson.escalated).toBe(true);
    expect(explainJson.caseStatus).toBe("NEEDS_OFFICER");
    expect(explainJson.explanation.tier).toBe("template");

    const auditRes = await getAdminAudit(
      makeReq(`http://localhost/api/admin/audit?caseId=${caseId}&action=LOW_CONFIDENCE_ESCALATION`, {
        user: "admin-demo-1",
      })
    );
    const auditJson = (await auditRes.json()) as { events: unknown[] };
    expect(auditJson.events.length).toBe(1);
  });

  it("Rate limiting returns 429 RATE_LIMITED and writes RATE_LIMITED audit event", async () => {
    process.env.RATE_LIMIT_PER_MIN = "3";

    for (let i = 0; i < 3; i++) {
      const okRes = await getCases(
        makeReq("http://localhost/api/cases", {
          user: "user-demo-1",
          ip: "10.10.0.55",
        })
      );
      expect(okRes.status).toBe(200);
    }

    const blockedRes = await getCases(
      makeReq("http://localhost/api/cases", {
        user: "user-demo-1",
        ip: "10.10.0.55",
      })
    );
    expect(blockedRes.status).toBe(429);
    expect(((await blockedRes.json()) as { code: string }).code).toBe("RATE_LIMITED");

    // Reset rate limit so admin can query audit log
    process.env.RATE_LIMIT_PER_MIN = "30";
    const auditRes = await getAdminAudit(
      makeReq("http://localhost/api/admin/audit?action=RATE_LIMITED", {
        user: "admin-demo-1",
        ip: "10.10.0.99",
      })
    );
    const auditJson = (await auditRes.json()) as { events: Array<{ action: string }> };
    expect(auditJson.events.length).toBeGreaterThanOrEqual(1);
  });

  it("Audit log is append-only (no update/delete API, PII masked, DB trigger enforced)", async () => {
    const exportedNames = Object.keys(auditLogger);
    for (const name of exportedNames) {
      expect(name.toLowerCase()).not.toContain("update");
      expect(name.toLowerCase()).not.toContain("delete");
      expect(name.toLowerCase()).not.toContain("remove");
    }

    const ev = await auditLogger.writeAuditEvent({
      actorType: "user",
      actorRef: "lakshmi@example.com",
      role: "user",
      action: "CONSENT_GIVEN",
      metadata: {
        phone: "9876543210",
        notes: "Call 9876543210 or email test@domain.in PAN ABCDE1234F",
      },
    });
    expect(ev.actorRef).not.toContain("lakshmi@example.com");
    expect(ev.metadata?.phone).toBe("[REDACTED]");
    expect(String(ev.metadata?.notes)).not.toContain("9876543210");
    expect(String(ev.metadata?.notes)).not.toContain("ABCDE1234F");

    const migrationSql = fs.readFileSync(
      path.resolve(process.cwd(), "db/migrations/0000_init.sql"),
      "utf8"
    );
    expect(migrationSql).toContain("prevent_audit_log_mutation()");
    expect(migrationSql).toContain('BEFORE UPDATE OR DELETE ON "audit_log"');
  });

  it("Supports assist mode, transcribe, referral creation, and health endpoint", async () => {
    const assistStart = await postAssistStart(
      makeReq("http://localhost/api/assist/start", {
        user: "user-demo-1",
        body: {
          helperId: "CSC-OD-104",
          centreCode: "OD-CTC-104",
          userConsentConfirmed: true,
          lang: "or",
        },
      })
    );
    expect(assistStart.status).toBe(200);
    expect(((await assistStart.json()) as { assistedMode: boolean }).assistedMode).toBe(true);

    const assistEnd = await postAssistEnd(
      makeReq("http://localhost/api/assist/end", {
        user: "user-demo-1",
        body: { helperId: "CSC-OD-104" },
      })
    );
    expect(assistEnd.status).toBe(200);
    expect(((await assistEnd.json()) as { assistedMode: boolean }).assistedMode).toBe(false);

    const transcribeRes = await postTranscribe(
      makeReq("http://localhost/api/transcribe", {
        user: "user-demo-1",
        body: { textFallback: "Need kirana stock loan", lang: "en" },
      })
    );
    expect(transcribeRes.status).toBe(200);
    const transcribeJson = (await transcribeRes.json()) as {
      text: string;
      provider: string;
    };
    expect(transcribeJson.text).toBe("Need kirana stock loan");
    expect(transcribeJson.provider).toBe("fallback");

    // Multipart form-data transcribe
    const form = new FormData();
    form.append("lang", "hi");
    form.append("audio", new Blob(["synthetic-audio"], { type: "audio/webm" }), "voice.webm");
    const formRes = await postTranscribe(
      new Request("http://localhost/api/transcribe", {
        method: "POST",
        headers: { "x-demo-user": "user-demo-1" },
        body: form,
      })
    );
    expect(formRes.status).toBe(200);
    const formJson = (await formRes.json()) as { lang: string; provider: string };
    expect(formJson.lang).toBe("hi");
    expect(formJson.provider).toBe("fallback");

    // Happy-path referral creation
    const cRes = await postConsent(
      makeReq("http://localhost/api/consent", {
        user: "user-demo-1",
        body: {
          scopes: ["upi_summary", "bill_payments"],
          purpose: "Happy path referral test",
          lang: "en",
          personaRef: "kirana-lakshmi",
        },
      })
    );
    const cJson = (await cRes.json()) as { consent: { id: string }; caseId: string };
    await postProfileBuild(
      makeReq("http://localhost/api/profile/build", {
        user: "user-demo-1",
        body: {
          caseId: cJson.caseId,
          consentId: cJson.consent.id,
          personaRef: "kirana-lakshmi",
        },
      })
    );
    const refRes = await postReferrals(
      makeReq("http://localhost/api/referrals", {
        user: "user-demo-1",
        body: { caseId: cJson.caseId, lenderRef: "SAHAYOG-NBFC-02" },
      })
    );
    expect(refRes.status).toBe(201);
    const refJson = (await refRes.json()) as {
      caseStatus: string;
      referral: { lenderRef: string; status: string };
    };
    expect(refJson.caseStatus).toBe("NEEDS_OFFICER");
    expect(refJson.referral.lenderRef).toBe("SAHAYOG-NBFC-02");
    expect(refJson.referral.status).toBe("NEEDS_OFFICER");

    const healthRes = await getHealth();
    expect(healthRes.status).toBe(200);
    const healthJson = (await healthRes.json()) as {
      ok: boolean;
      demoMode: boolean;
      db: { ok: boolean; mode: string };
    };
    expect(healthJson.ok).toBe(true);
    expect(healthJson.demoMode).toBe(true);
    expect(healthJson.db.mode).toBe("memory-demo");
  });
});
