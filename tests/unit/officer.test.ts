// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase-admin/app", async (importOriginal) => {
  if (process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    return importOriginal();
  }
  const mod = await import("./helpers/firebaseTestMock");
  return mod.createFirebaseAdminAppMock();
});

vi.mock("firebase-admin/auth", async (importOriginal) => {
  if (process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    return importOriginal();
  }
  const mod = await import("./helpers/firebaseTestMock");
  return mod.createFirebaseAdminAuthMock();
});

vi.mock("firebase-admin/firestore", async (importOriginal) => {
  if (process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    return importOriginal();
  }
  const mod = await import("./helpers/firebaseTestMock");
  return mod.createFirebaseAdminFirestoreMock();
});

import type { AuditEvent, CaseSummary } from "@/lib/contracts";
import {
  calculateSlaStatus,
  computeQueueCounts,
  ensureMaskedRef,
  escapeCsvCell,
  filterAndSortQueue,
  generateMaskedAuditCsv,
  isCaseSlaOverdue,
  maskSensitiveText,
  validateDecisionReason,
} from "@/app/officer/_lib/utils";
import {
  getSeededBearerToken,
  resetTestStore,
  setupFirebaseTestEnv,
} from "./helpers/firebaseTestMock";
import { POST as postConsent } from "@/app/api/consent/route";
import { POST as postConsentWithdraw } from "@/app/api/consent/withdraw/route";
import { GET as getOfficerQueue } from "@/app/api/officer/queue/route";
import { POST as postOfficerDecision } from "@/app/api/officer/decision/route";
import { GET as getAdminAudit } from "@/app/api/admin/audit/route";

const SEEDED_PENDING_CASE_ID = "33333333-3333-4333-8333-333333333302";

function makeAuthReq(
  url: string,
  options: {
    method?: string;
    user?: string;
    extraHeaders?: Record<string, string>;
    body?: unknown;
  } = {}
): Request {
  const headers = new Headers();
  if (options.user) {
    headers.set("authorization", `Bearer ${getSeededBearerToken(options.user)}`);
  }
  if (options.extraHeaders) {
    for (const [k, v] of Object.entries(options.extraHeaders)) {
      headers.set(k, v);
    }
  }
  if (options.body !== undefined) {
    headers.set("content-type", "application/json");
  }
  return new Request(url, {
    method: options.method ?? (options.body !== undefined ? "POST" : "GET"),
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

function makeCase(overrides: Partial<CaseSummary>): CaseSummary {
  const baseTime = Date.parse("2026-12-10T10:00:00.000Z");
  return {
    id: "case-default",
    userId: "user-1",
    maskedUserRef: "USR-1001",
    consentId: "cns-1",
    personaRef: "kirana-hi",
    lang: "hi",
    status: "NEEDS_OFFICER",
    assistedMode: false,
    profile: null,
    explanation: null,
    referral: null,
    timeline: [],
    aiTier: "groq",
    confidence: 0.75,
    needsHuman: true,
    escalationReason: "Manual check",
    slaDueAt: new Date(baseTime + 18 * 3_600_000).toISOString(),
    slaBreached: false,
    createdAt: new Date(baseTime - 6 * 3_600_000).toISOString(),
    updatedAt: new Date(baseTime - 5 * 3_600_000).toISOString(),
    ...overrides,
  };
}

describe("Officer SLA countdown & overdue calculation", () => {
  const now = Date.parse("2026-12-10T10:00:00.000Z");

  it("formats remaining hours and minutes accurately (e.g. 18h 20m left)", () => {
    const dueAt = new Date(now + (18 * 60 + 20) * 60_000).toISOString();
    const res = calculateSlaStatus(dueAt, now, false, "NEEDS_OFFICER");
    expect(res.isOverdue).toBe(false);
    expect(res.label).toBe("18h 20m left");
    expect(res.urgency).toBe("normal");
  });

  it("marks cases within 4h as warning urgency", () => {
    const dueAt = new Date(now + 45 * 60_000).toISOString();
    const res = calculateSlaStatus(dueAt, now, false, "NEEDS_OFFICER");
    expect(res.isOverdue).toBe(false);
    expect(res.label).toBe("45m left");
    expect(res.urgency).toBe("warning");
  });

  it("returns SLA OVERDUE when due time has passed or slaBreached is true", () => {
    const pastDue = new Date(now - 2 * 3_600_000).toISOString();
    const resPast = calculateSlaStatus(pastDue, now, false, "NEEDS_OFFICER");
    expect(resPast.isOverdue).toBe(true);
    expect(resPast.label).toBe("SLA OVERDUE");
    expect(resPast.urgency).toBe("overdue");

    const futureDue = new Date(now + 5 * 3_600_000).toISOString();
    const resBreached = calculateSlaStatus(futureDue, now, true, "NEEDS_OFFICER");
    expect(resBreached.isOverdue).toBe(true);
    expect(resBreached.label).toBe("SLA OVERDUE");
  });

  it("treats terminal cases without slaBreached as non-overdue", () => {
    const pastDue = new Date(now - 5 * 3_600_000).toISOString();
    const approved = makeCase({
      status: "APPROVED",
      slaDueAt: pastDue,
      slaBreached: false,
    });
    expect(isCaseSlaOverdue(approved, now)).toBe(false);

    const completed = calculateSlaStatus(pastDue, now, false, "APPROVED");
    expect(completed.isOverdue).toBe(false);
    expect(completed.label).toBe("Completed");
  });
});

describe("Officer queue filtering & sorting", () => {
  const now = Date.parse("2026-12-10T10:00:00.000Z");

  const sampleCases: CaseSummary[] = [
    makeCase({
      id: "case-pending-normal",
      status: "NEEDS_OFFICER",
      needsHuman: true,
      slaDueAt: new Date(now + 12 * 3_600_000).toISOString(),
      slaBreached: false,
      createdAt: new Date(now - 10 * 3_600_000).toISOString(),
    }),
    makeCase({
      id: "case-overdue",
      status: "NEEDS_OFFICER",
      needsHuman: true,
      slaDueAt: new Date(now - 3 * 3_600_000).toISOString(),
      slaBreached: true,
      createdAt: new Date(now - 27 * 3_600_000).toISOString(),
    }),
    makeCase({
      id: "case-approved",
      status: "APPROVED",
      needsHuman: false,
      slaDueAt: new Date(now - 20 * 3_600_000).toISOString(),
      slaBreached: false,
      createdAt: new Date(now - 48 * 3_600_000).toISOString(),
    }),
    makeCase({
      id: "case-rejected",
      status: "REJECTED",
      needsHuman: false,
      slaDueAt: new Date(now - 10 * 3_600_000).toISOString(),
      slaBreached: false,
      createdAt: new Date(now - 36 * 3_600_000).toISOString(),
    }),
    makeCase({
      id: "case-info",
      status: "INFO_REQUESTED",
      needsHuman: true,
      slaDueAt: new Date(now + 3 * 3_600_000).toISOString(),
      slaBreached: false,
      createdAt: new Date(now - 15 * 3_600_000).toISOString(),
    }),
  ];

  it("filters across all queue filter modes accurately", () => {
    expect(filterAndSortQueue(sampleCases, "all", "priority", now)).toHaveLength(5);
    expect(
      filterAndSortQueue(sampleCases, "pending", "priority", now).map((c) => c.id)
    ).toEqual(["case-overdue", "case-pending-normal"]);
    expect(
      filterAndSortQueue(sampleCases, "needs_human", "priority", now).map((c) => c.id)
    ).toEqual(["case-overdue", "case-info", "case-pending-normal"]);
    expect(
      filterAndSortQueue(sampleCases, "approved", "priority", now).map((c) => c.id)
    ).toEqual(["case-approved"]);
    expect(
      filterAndSortQueue(sampleCases, "rejected", "priority", now).map((c) => c.id)
    ).toEqual(["case-rejected"]);
    expect(
      filterAndSortQueue(sampleCases, "info_requested", "priority", now).map((c) => c.id)
    ).toEqual(["case-info"]);
    expect(
      filterAndSortQueue(sampleCases, "sla_overdue", "priority", now).map((c) => c.id)
    ).toEqual(["case-overdue"]);
  });

  it("sorts by priority (SLA-breached & escalated first) and by age (oldest first)", () => {
    const byPriority = filterAndSortQueue(sampleCases, "all", "priority", now);
    expect(byPriority[0]?.id).toBe("case-overdue");
    expect(byPriority[1]?.id).toBe("case-info");
    expect(byPriority[2]?.id).toBe("case-pending-normal");

    const byAge = filterAndSortQueue(sampleCases, "all", "age", now);
    expect(byAge.map((c) => c.id)).toEqual([
      "case-approved",
      "case-rejected",
      "case-overdue",
      "case-info",
      "case-pending-normal",
    ]);
  });

  it("computes accurate queue counts", () => {
    const counts = computeQueueCounts(sampleCases, now);
    expect(counts).toEqual({
      all: 5,
      needs_human: 3,
      pending: 2,
      approved: 1,
      rejected: 1,
      info_requested: 1,
      sla_overdue: 1,
    });
  });
});

describe("Officer decision reason validation (>= 15 chars)", () => {
  it("rejects empty or whitespace-padded short reasons", () => {
    const empty = validateDecisionReason("   ");
    expect(empty.valid).toBe(false);
    expect(empty.trimmedLength).toBe(0);
    expect(empty.remainingChars).toBe(15);

    const short = validateDecisionReason("   Too short   ");
    expect(short.valid).toBe(false);
    expect(short.trimmedLength).toBe(9);
    expect(short.remainingChars).toBe(6);
  });

  it("accepts reasons with >= 15 trimmed characters up to 1000 characters", () => {
    const exact15 = validateDecisionReason("123456789012345");
    expect(exact15.valid).toBe(true);
    expect(exact15.trimmedLength).toBe(15);
    expect(exact15.remainingChars).toBe(0);

    const validReason = validateDecisionReason(
      "Verified 6 months of steady UPI inflows and regular bill payments."
    );
    expect(validReason.valid).toBe(true);
  });

  it("rejects reasons exceeding 1000 characters", () => {
    const tooLong = validateDecisionReason("a".repeat(1001));
    expect(tooLong.valid).toBe(false);
    expect(tooLong.error).toContain("1000");
  });
});

describe("CSV escaping & PII masking helpers", () => {
  it("escapes commas, quotes, newlines, and neutralizes formula injection", () => {
    expect(escapeCsvCell("plain")).toBe("plain");
    expect(escapeCsvCell('hello, "world"')).toBe('"hello, ""world"""');
    expect(escapeCsvCell("line1\nline2")).toBe('"line1\nline2"');
    expect(escapeCsvCell("=CMD('calc')")).toBe("'=CMD('calc')");
    expect(escapeCsvCell("+1234")).toBe("'+1234");
    expect(escapeCsvCell("-1+1")).toBe("'-1+1");
    expect(escapeCsvCell("@SUM(A1)")).toBe("'@SUM(A1)");
  });

  it("masks phones, emails, UPI IDs, and 12-digit Aadhaar-like numbers", () => {
    const raw =
      "User raj@okaxis phone +91 9876543210 email test@example.com id 1234 5678 9012";
    const masked = maskSensitiveText(raw);
    expect(masked).not.toContain("9876543210");
    expect(masked).not.toContain("test@example.com");
    expect(masked).not.toContain("raj@okaxis");
    expect(masked).not.toContain("1234 5678 9012");
    expect(masked).toContain("<EMAIL_MASKED>");
    expect(masked).toContain("<UPI_MASKED>");
    expect(masked).toContain("<PHONE_MASKED>");
    expect(masked).toContain("<ID_MASKED>");
  });

  it("preserves already masked refs and masks raw refs deterministically", () => {
    expect(ensureMaskedRef("USR-9012", "USR")).toBe("USR-9012");
    const masked = ensureMaskedRef("ramesh.kumar@gmail.com", "USR");
    expect(masked).toMatch(/^USR-\d{4}$/);
    expect(masked).not.toContain("ramesh");
  });

  it("generates a masked CSV export from AuditEvent rows", () => {
    const events: AuditEvent[] = [
      {
        id: "aud-1",
        ts: "2026-12-10T09:00:00.000Z",
        actorType: "officer",
        actorRef: "officer-raw-id",
        role: "officer",
        action: "OFFICER_APPROVED",
        caseId: "case-101",
        modelTier: "none",
        confidence: null,
        outputSummary: 'Approved for "LND-01", contact 9876543210',
        metadata: { phone: "9876543210", lenderRef: "LND-01" },
      },
    ];

    const csv = generateMaskedAuditCsv(events);
    const lines = csv.split("\n");
    expect(lines[0]).toBe(
      "timestamp,actor_ref,actor_type,role,action,case_id,model_tier,confidence,metadata_summary"
    );
    expect(lines[1]).toMatch(/OFF-\d{4}/);
    expect(lines[1]).not.toContain("officer-raw-id");
    expect(lines[1]).not.toContain("9876543210");
    expect(lines[1]).toContain("<PHONE_MASKED>");
    expect(lines[1]).toContain("phone=<MASKED>");
  });
});

describe("Officer & Admin Firebase-protected API behavior", () => {
  const origEnv = { ...process.env };

  beforeEach(async () => {
    setupFirebaseTestEnv();
    process.env.RATE_LIMIT_PER_MIN = "60";
    await resetTestStore();
  });

  afterEach(() => {
    process.env = { ...origEnv };
  });

  it("blocks x-demo-user / unauthenticated access and enforces officer/admin roles", async () => {
    const legacyQueue = await getOfficerQueue(
      makeAuthReq("http://localhost/api/officer/queue", {
        extraHeaders: { "x-demo-user": "officer-test-1", "x-demo-role": "officer" },
      })
    );
    expect(legacyQueue.status).toBe(401);

    const borrowerQueue = await getOfficerQueue(
      makeAuthReq("http://localhost/api/officer/queue", { user: "user-test-1" })
    );
    expect(borrowerQueue.status).toBe(403);

    const officerAudit = await getAdminAudit(
      makeAuthReq("http://localhost/api/admin/audit", { user: "officer-test-1" })
    );
    expect(officerAudit.status).toBe(403);
  });

  it("blocks officer decision when consent is WITHDRAWN", async () => {
    const cRes = await postConsent(
      makeAuthReq("http://localhost/api/consent", {
        user: "user-test-1",
        body: {
          scopes: ["upi_summary"],
          purpose: "Officer consent guard check",
          lang: "en",
          personaRef: "veg-vendor",
        },
      })
    );
    const { consent, caseId } = (await cRes.json()) as {
      consent: { id: string };
      caseId: string;
    };

    await postConsentWithdraw(
      makeAuthReq("http://localhost/api/consent/withdraw", {
        user: "user-test-1",
        body: { consentId: consent.id, caseId },
      })
    );

    const decisionRes = await postOfficerDecision(
      makeAuthReq("http://localhost/api/officer/decision", {
        user: "officer-test-1",
        body: {
          caseId,
          decision: "APPROVED",
          reason: "Attempting approval after withdrawal should fail.",
        },
      })
    );
    expect(decisionRes.status).toBe(409);
    expect(((await decisionRes.json()) as { code: string }).code).toBe("CONSENT_WITHDRAWN");
  });

  it("updates case status and appends audit event on valid decision", async () => {
    const queueBeforeRes = await getOfficerQueue(
      makeAuthReq("http://localhost/api/officer/queue?filter=pending&sort=priority", {
        user: "officer-test-1",
      })
    );
    expect(queueBeforeRes.status).toBe(200);
    const queueBefore = (await queueBeforeRes.json()) as {
      cases: Array<{ id: string }>;
    };
    expect(queueBefore.cases.some((c) => c.id === SEEDED_PENDING_CASE_ID)).toBe(true);

    const decRes = await postOfficerDecision(
      makeAuthReq("http://localhost/api/officer/decision", {
        user: "officer-test-1",
        body: {
          caseId: SEEDED_PENDING_CASE_ID,
          decision: "INFO_REQUESTED",
          reason: "Requested 1 additional month of UPI settlement statements.",
        },
      })
    );
    expect(decRes.status).toBe(200);
    const decJson = (await decRes.json()) as { status: string };
    expect(decJson.status).toBe("INFO_REQUESTED");

    const auditRes = await getAdminAudit(
      makeAuthReq(
        `http://localhost/api/admin/audit?caseId=${SEEDED_PENDING_CASE_ID}&action=OFFICER_INFO_REQUESTED`,
        { user: "admin-test-1" }
      )
    );
    expect(auditRes.status).toBe(200);
    const auditJson = (await auditRes.json()) as { events: Array<{ action: string }> };
    expect(auditJson.events[0]?.action).toBe("OFFICER_INFO_REQUESTED");
  });

  it("paginates audit events cleanly via /api/admin/audit", async () => {
    // Generate additional audit events so total exceeds page size of 5
    for (let i = 0; i < 3; i += 1) {
      await postConsent(
        makeAuthReq("http://localhost/api/consent", {
          user: "user-test-1",
          body: {
            scopes: ["upi_summary"],
            purpose: `Pagination audit check ${i}`,
            lang: "en",
            personaRef: "gig-rider",
          },
        })
      );
    }

    const page1Res = await getAdminAudit(
      makeAuthReq("http://localhost/api/admin/audit?page=1&limit=5", {
        user: "admin-test-1",
      })
    );
    expect(page1Res.status).toBe(200);
    const page1 = (await page1Res.json()) as {
      events: AuditEvent[];
      total: number;
      page: number;
      limit: number;
    };
    expect(page1.events).toHaveLength(5);
    expect(page1.total).toBeGreaterThan(5);

    const page2Res = await getAdminAudit(
      makeAuthReq("http://localhost/api/admin/audit?page=2&limit=5", {
        user: "admin-test-1",
      })
    );
    const page2 = (await page2Res.json()) as {
      events: AuditEvent[];
      total: number;
    };
    expect(page2.events.length).toBeGreaterThan(0);
    expect(page2.events[0]?.id).not.toBe(page1.events[0]?.id);
  });
});
