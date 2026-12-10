import { describe, expect, it, beforeEach } from "vitest";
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
  applyMockOfficerDecision,
  getMockAuditEvents,
  getMockCaseDetail,
  getMockQueue,
  resetMockFallbackStore,
} from "@/app/officer/_lib/mockFallback";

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

describe("Local mock fallback store behavior", () => {
  beforeEach(() => {
    resetMockFallbackStore();
  });

  it("blocks officer decision when consent is WITHDRAWN", () => {
    const withdrawnDetail = getMockCaseDetail("case-106-withdrawn");
    expect(withdrawnDetail?.consent?.status).toBe("WITHDRAWN");

    expect(() =>
      applyMockOfficerDecision({
        caseId: "case-106-withdrawn",
        decision: "APPROVED",
        reason: "Attempting approval after withdrawal should fail.",
        officerRef: "OFF-1042",
      })
    ).toThrow("CONSENT_WITHDRAWN");
  });

  it("updates case status and appends audit event on valid decision", () => {
    const queueBefore = getMockQueue("pending", "priority");
    expect(queueBefore.cases.some((c) => c.id === "case-102-insufficient")).toBe(
      true
    );

    const result = applyMockOfficerDecision({
      caseId: "case-102-insufficient",
      decision: "INFO_REQUESTED",
      reason: "Requested 1 additional month of UPI settlement statements.",
      officerRef: "OFF-1042",
    });

    expect(result.status).toBe("INFO_REQUESTED");
    const updated = getMockCaseDetail("case-102-insufficient");
    expect(updated?.case.status).toBe("INFO_REQUESTED");
    expect(updated?.auditEvents[0]?.action).toBe("OFFICER_INFO_REQUESTED");
  });

  it("paginates audit events at 25 per page", () => {
    const page1 = getMockAuditEvents({ page: 1, limit: 25 });
    const page2 = getMockAuditEvents({ page: 2, limit: 25 });

    expect(page1.events).toHaveLength(25);
    expect(page1.total).toBeGreaterThan(25);
    expect(page2.events.length).toBe(page1.total - 25);
  });
});
