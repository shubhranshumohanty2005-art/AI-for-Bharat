import type {
  AuditAction,
  AuditEvent,
  CaseStatus,
  CaseSummary,
  Lang,
  ScoreBand,
} from "@/lib/contracts";

export type QueueFilter =
  | "all"
  | "needs_human"
  | "pending"
  | "approved"
  | "rejected"
  | "info_requested"
  | "sla_overdue";

export type QueueSort = "priority" | "age";

export interface SlaStatus {
  isOverdue: boolean;
  remainingMs: number;
  label: string;
  urgency: "overdue" | "warning" | "normal";
}

export interface ReasonValidationResult {
  valid: boolean;
  trimmedLength: number;
  remainingChars: number;
  error?: string;
}

export const MIN_DECISION_REASON_CHARS = 15;
export const MAX_DECISION_REASON_CHARS = 1000;
export const DEFAULT_CONFIDENCE_THRESHOLD = 0.7;

const TERMINAL_STATUSES: ReadonlySet<CaseStatus> = new Set([
  "APPROVED",
  "REJECTED",
  "WITHDRAWN",
]);

/**
 * Determine whether a case has breached or exceeded its officer SLA.
 */
export function isCaseSlaOverdue(
  c: Pick<CaseSummary, "slaDueAt" | "slaBreached" | "status">,
  nowMs: number = Date.now()
): boolean {
  if (c.slaBreached) return true;
  if (TERMINAL_STATUSES.has(c.status)) return false;
  const dueMs = Date.parse(c.slaDueAt);
  if (Number.isNaN(dueMs)) return false;
  return dueMs <= nowMs;
}

/**
 * Compute live SLA countdown display and urgency level.
 */
export function calculateSlaStatus(
  slaDueAt: string,
  nowMs: number = Date.now(),
  slaBreachedFlag: boolean = false,
  status?: CaseStatus
): SlaStatus {
  const dueMs = Date.parse(slaDueAt);
  const isTerminal = status ? TERMINAL_STATUSES.has(status) : false;

  if (slaBreachedFlag) {
    const remainingMs = Number.isNaN(dueMs) ? 0 : Math.min(0, dueMs - nowMs);
    return {
      isOverdue: true,
      remainingMs,
      label: "SLA OVERDUE",
      urgency: "overdue",
    };
  }

  if (isTerminal) {
    return {
      isOverdue: false,
      remainingMs: 0,
      label: "Completed",
      urgency: "normal",
    };
  }

  if (Number.isNaN(dueMs)) {
    return {
      isOverdue: false,
      remainingMs: 0,
      label: "SLA N/A",
      urgency: "normal",
    };
  }

  const remainingMs = dueMs - nowMs;
  if (remainingMs <= 0) {
    return {
      isOverdue: true,
      remainingMs,
      label: "SLA OVERDUE",
      urgency: "overdue",
    };
  }

  const totalMinutes = Math.floor(remainingMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  let label: string;
  if (hours > 0) {
    label = `${hours}h ${minutes}m left`;
  } else if (minutes > 0) {
    label = `${minutes}m left`;
  } else {
    label = "< 1m left";
  }

  const urgency = remainingMs <= 4 * 3_600_000 ? "warning" : "normal";

  return {
    isOverdue: false,
    remainingMs,
    label,
    urgency,
  };
}

/**
 * Check if a case matches a specific queue filter.
 */
export function matchesQueueFilter(
  c: CaseSummary,
  filter: QueueFilter,
  nowMs: number = Date.now()
): boolean {
  switch (filter) {
    case "all":
      return true;
    case "needs_human":
      return c.needsHuman || c.status === "NEEDS_OFFICER";
    case "pending":
      return c.status === "NEEDS_OFFICER";
    case "approved":
      return c.status === "APPROVED";
    case "rejected":
      return c.status === "REJECTED";
    case "info_requested":
      return c.status === "INFO_REQUESTED";
    case "sla_overdue":
      return isCaseSlaOverdue(c, nowMs);
  }
}

/**
 * Filter and sort officer queue cases deterministically.
 */
export function filterAndSortQueue(
  cases: readonly CaseSummary[],
  filter: QueueFilter,
  sort: QueueSort,
  nowMs: number = Date.now()
): CaseSummary[] {
  const filtered = cases.filter((c) => matchesQueueFilter(c, filter, nowMs));

  return [...filtered].sort((a, b) => {
    if (sort === "age") {
      const aCreated = Date.parse(a.createdAt) || 0;
      const bCreated = Date.parse(b.createdAt) || 0;
      if (aCreated !== bCreated) return aCreated - bCreated;
      return a.id.localeCompare(b.id);
    }

    // Priority sort: SLA-breached/overdue first, then escalated/NEEDS_OFFICER,
    // then earliest SLA due timestamp, then oldest createdAt.
    const aOverdue = isCaseSlaOverdue(a, nowMs) ? 1 : 0;
    const bOverdue = isCaseSlaOverdue(b, nowMs) ? 1 : 0;
    if (aOverdue !== bOverdue) return bOverdue - aOverdue;

    const aEscalated = a.needsHuman || a.status === "NEEDS_OFFICER" ? 1 : 0;
    const bEscalated = b.needsHuman || b.status === "NEEDS_OFFICER" ? 1 : 0;
    if (aEscalated !== bEscalated) return bEscalated - aEscalated;

    const aDue = Date.parse(a.slaDueAt) || Number.MAX_SAFE_INTEGER;
    const bDue = Date.parse(b.slaDueAt) || Number.MAX_SAFE_INTEGER;
    if (aDue !== bDue) return aDue - bDue;

    const aCreated = Date.parse(a.createdAt) || 0;
    const bCreated = Date.parse(b.createdAt) || 0;
    if (aCreated !== bCreated) return aCreated - bCreated;

    return a.id.localeCompare(b.id);
  });
}

/**
 * Compute per-filter badge counts from a full case list.
 */
export function computeQueueCounts(
  cases: readonly CaseSummary[],
  nowMs: number = Date.now()
): Record<QueueFilter, number> {
  const filters: QueueFilter[] = [
    "all",
    "needs_human",
    "pending",
    "approved",
    "rejected",
    "info_requested",
    "sla_overdue",
  ];
  const counts = {} as Record<QueueFilter, number>;
  for (const f of filters) {
    counts[f] = cases.filter((c) => matchesQueueFilter(c, f, nowMs)).length;
  }
  return counts;
}

/**
 * Validate mandatory officer decision reason (>= 15 trimmed chars, <= 1000 chars).
 */
export function validateDecisionReason(
  reason: string
): ReasonValidationResult {
  const trimmed = reason.trim();
  const trimmedLength = trimmed.length;
  const remainingChars = Math.max(0, MIN_DECISION_REASON_CHARS - trimmedLength);

  if (trimmedLength < MIN_DECISION_REASON_CHARS) {
    return {
      valid: false,
      trimmedLength,
      remainingChars,
      error: `Please provide at least ${MIN_DECISION_REASON_CHARS} characters (${remainingChars} more needed).`,
    };
  }

  if (trimmedLength > MAX_DECISION_REASON_CHARS) {
    return {
      valid: false,
      trimmedLength,
      remainingChars: 0,
      error: `Reason must be ${MAX_DECISION_REASON_CHARS} characters or fewer.`,
    };
  }

  return {
    valid: true,
    trimmedLength,
    remainingChars: 0,
  };
}

/**
 * Mask any accidental PII tokens (phone numbers, emails, Aadhaar-like 12-digit numbers, UPI IDs).
 */
export function maskSensitiveText(input: string): string {
  if (!input) return "";
  return input
    // Email addresses
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "<EMAIL_MASKED>")
    // UPI handles like name@upi or 9876543210@okaxis
    .replace(/\b[A-Za-z0-9._-]{2,}@[A-Za-z]{2,}\b/g, "<UPI_MASKED>")
    // Aadhaar-like 12 digit sequences (with optional spaces/dashes)
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, "<ID_MASKED>")
    // Indian 10-digit mobile numbers (optional +91)
    .replace(/(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g, "<PHONE_MASKED>");
}

/**
 * Ensure an actor or user reference is masked (e.g., USR-XXXX, OFF-XXXX, ADM-XXXX).
 */
export function ensureMaskedRef(
  rawRef: string | null | undefined,
  prefix: "USR" | "OFF" | "ADM" | "HLP" | "SYS" = "USR"
): string {
  if (!rawRef) return `${prefix}-0000`;
  const trimmed = rawRef.trim();
  if (/^(USR|OFF|ADM|HLP|SYS)-[A-Za-z0-9]{4,}$/i.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  let hash = 0;
  for (let i = 0; i < trimmed.length; i++) {
    hash = (hash * 31 + trimmed.charCodeAt(i)) >>> 0;
  }
  const code = (hash % 10000).toString().padStart(4, "0");
  return `${prefix}-${code}`;
}

/**
 * Format a safe masked summary string for audit metadata.
 */
export function formatMaskedMetadataSummary(event: AuditEvent): string {
  const parts: string[] = [];
  if (event.outputSummary) {
    parts.push(maskSensitiveText(event.outputSummary));
  }
  if (event.metadata && Object.keys(event.metadata).length > 0) {
    const safePairs = Object.entries(event.metadata).map(([k, v]) => {
      const lowerKey = k.toLowerCase();
      if (
        lowerKey.includes("phone") ||
        lowerKey.includes("email") ||
        lowerKey.includes("aadhaar") ||
        lowerKey.includes("pan") ||
        lowerKey.includes("name")
      ) {
        return `${k}=<MASKED>`;
      }
      const strVal =
        typeof v === "string" ? maskSensitiveText(v) : JSON.stringify(v);
      return `${k}=${strVal}`;
    });
    parts.push(safePairs.join("; "));
  }
  return parts.join(" | ") || "—";
}

/**
 * Escape a single CSV cell safely (handles quotes, commas, newlines, and spreadsheet formula injection).
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let str = String(value);

  // Guard against CSV formula injection in Excel/Sheets
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generate a masked CSV string from AuditEvent rows.
 */
export function generateMaskedAuditCsv(events: readonly AuditEvent[]): string {
  const headers = [
    "timestamp",
    "actor_ref",
    "actor_type",
    "role",
    "action",
    "case_id",
    "model_tier",
    "confidence",
    "metadata_summary",
  ];

  const rows = events.map((ev) => {
    const prefixMap = {
      user: "USR",
      officer: "OFF",
      admin: "ADM",
      helper: "HLP",
      system: "SYS",
    } as const;
    const maskedActor = ensureMaskedRef(
      ev.actorRef,
      prefixMap[ev.actorType] ?? "USR"
    );
    const maskedSummary = formatMaskedMetadataSummary(ev);

    return [
      ev.ts,
      maskedActor,
      ev.actorType,
      ev.role,
      ev.action,
      ev.caseId ?? "",
      ev.modelTier,
      ev.confidence !== null && ev.confidence !== undefined
        ? ev.confidence.toFixed(2)
        : "",
      maskedSummary,
    ]
      .map(escapeCsvCell)
      .join(",");
  });

  return [headers.join(","), ...rows].join("\n");
}

export function formatLanguageLabel(lang: Lang): string {
  switch (lang) {
    case "en":
      return "EN · English";
    case "hi":
      return "HI · हिन्दी";
    case "or":
      return "OR · ଓଡ଼ିଆ";
  }
}

export function formatBandLabel(band: ScoreBand | null): string {
  if (!band) return "Insufficient Data";
  return band;
}

export function formatShortDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export const ALL_AUDIT_ACTIONS: readonly AuditAction[] = [
  "CONSENT_GIVEN",
  "CONSENT_WITHDRAWN",
  "CONNECTOR_CALL",
  "PROFILE_BUILT",
  "AI_EXPLANATION",
  "AI_NEXT_STEPS",
  "LOW_CONFIDENCE_ESCALATION",
  "REFERRAL_CREATED",
  "OFFICER_APPROVED",
  "OFFICER_REJECTED",
  "OFFICER_INFO_REQUESTED",
  "ASSIST_STARTED",
  "ASSIST_ENDED",
  "SLA_BREACH",
  "GUARDRAIL_BLOCK",
  "RATE_LIMITED",
  "DAILY_AI_CAP_REACHED",
] as const;
