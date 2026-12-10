import type { CashflowProfile } from "@/lib/contracts";

export type PiiTokenKind = "USER" | "PHONE" | "ACCT" | "ID";

export interface PiiTokenEntry {
  token: string;
  kind: PiiTokenKind;
  raw: string;
  restoreAllowed: boolean;
  safeDisplay?: string;
}

export interface PiiTokenMap {
  byToken: Record<string, PiiTokenEntry>;
  byRaw: Record<string, string>;
  counters: Record<PiiTokenKind, number>;
}

export interface MaskPiiOptions {
  tokenMap?: PiiTokenMap;
  /**
   * Optional list of known person/entity names to mask into <USER_n>.
   */
  knownNames?: string[];
  /**
   * Optional map of raw identifier (or known name) -> safe non-PII display ref
   * (e.g. personaRef) that may be restored server-side by unmaskPii.
   */
  safeDisplayRefs?: Record<string, string>;
}

export interface MaskPiiResult {
  maskedText: string;
  tokenMap: PiiTokenMap;
  detectedCount: number;
}

export function createTokenMap(): PiiTokenMap {
  return {
    byToken: {},
    byRaw: {},
    counters: {
      USER: 0,
      PHONE: 0,
      ACCT: 0,
      ID: 0,
    },
  };
}

const AADHAAR_CHECK_RE = /(?<![\d-])(?:\d{4}[\s-]\d{4}[\s-]\d{4}|\d{12})(?![\d-])/;
const PAN_CHECK_RE = /\b[A-Z]{5}[0-9]{4}[A-Z]\b/;
const CARD_OR_LONG_ACCT_CHECK_RE =
  /(?<![\d-])(?:\d{4}[\s-]\d{4}[\s-]\d{4}[\s-]\d{1,7}|\d{9,19})(?![\d-])/;
const OTP_CHECK_RE = /\b(?:otp|pin|mpin|cvv)\b/i;

function isSensitiveRawValue(value: string): boolean {
  const trimmed = value.trim();
  return (
    AADHAAR_CHECK_RE.test(trimmed) ||
    PAN_CHECK_RE.test(trimmed) ||
    CARD_OR_LONG_ACCT_CHECK_RE.test(trimmed) ||
    OTP_CHECK_RE.test(trimmed)
  );
}

function registerToken(
  map: PiiTokenMap,
  kind: PiiTokenKind,
  raw: string,
  restoreAllowed: boolean,
  safeDisplay?: string
): string {
  const key = `${kind}:${raw}`;
  const existing = map.byRaw[key];
  if (existing) {
    return existing;
  }

  map.counters[kind] += 1;
  const token = `<${kind}_${map.counters[kind]}>`;
  const canRestore =
    restoreAllowed &&
    Boolean(safeDisplay) &&
    !isSensitiveRawValue(raw) &&
    !isSensitiveRawValue(safeDisplay ?? "");

  map.byRaw[key] = token;
  map.byToken[token] = {
    token,
    kind,
    raw,
    restoreAllowed: canRestore,
    safeDisplay: canRestore ? safeDisplay : undefined,
  };
  return token;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Masks raw PII (UPI IDs, cards/bank accounts, Aadhaar, PAN, phone numbers,
 * OTP/PINs, and named user labels) into deterministic session tokens such as
 * <USER_1>, <ACCT_1>, <PHONE_1>, <ID_1>. Raw identifiers never leave to an LLM.
 */
export function maskPii(
  input: string,
  options: MaskPiiOptions = {}
): MaskPiiResult {
  const tokenMap = options.tokenMap ?? createTokenMap();
  const safeRefs = options.safeDisplayRefs ?? {};
  let text = input;
  let detectedCount = 0;

  const replaceWith = (
    regex: RegExp,
    kind: PiiTokenKind,
    restoreAllowed: boolean,
    extractSafeDisplay?: (raw: string) => string | undefined
  ) => {
    text = text.replace(regex, (match) => {
      if (/^<(?:USER|PHONE|ACCT|ID)_\d+>$/.test(match)) {
        return match;
      }
      detectedCount += 1;
      const safe = extractSafeDisplay?.(match) ?? safeRefs[match];
      return registerToken(tokenMap, kind, match, restoreAllowed, safe);
    });
  };

  // 1. Known names explicitly provided by caller
  if (options.knownNames && options.knownNames.length > 0) {
    const sorted = [...options.knownNames]
      .map((n) => n.trim())
      .filter((n) => n.length >= 2)
      .sort((a, b) => b.length - a.length);
    for (const name of sorted) {
      const nameRe = new RegExp(`\\b${escapeRegExp(name)}\\b`, "gi");
      replaceWith(nameRe, "USER", Boolean(safeRefs[name]), (m) => safeRefs[m] ?? safeRefs[name]);
    }
  }

  // 2. UPI IDs & email-like identifiers (never restore raw)
  replaceWith(
    /\b[a-zA-Z0-9][a-zA-Z0-9._-]{1,}@[a-zA-Z0-9.-]{2,}\b/g,
    "ACCT",
    false
  );

  // 3. PAN numbers (ABCDE1234F)
  replaceWith(/\b[A-Z]{5}[0-9]{4}[A-Z]\b/g, "ID", false);

  // 4. Prefixed or formatted phone numbers (+91..., 0..., or 5-5 / 3-3-4 grouped)
  replaceWith(
    /(?<!\d)\+91[\s-]?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g,
    "PHONE",
    false
  );
  replaceWith(
    /(?<!\d)(?:0[6-9]\d{4}[\s-]?\d{5}|[6-9]\d{4}[\s-]\d{5})(?!\d)/g,
    "PHONE",
    false
  );
  replaceWith(/(?<!\d)(?:\+91[\s-]?)?\d{3}[\s-]\d{3}[\s-]\d{4}(?!\d)/g, "PHONE", false);

  // 5. Card numbers (13-19 digits or 4-4-4-4 grouped) — check before 12-digit Aadhaar
  replaceWith(
    /(?<![\d-])(?:\d{4}[\s-]\d{4}[\s-]\d{4}[\s-]\d{1,7}|\d{13,19})(?![\d-])/g,
    "ACCT",
    false
  );

  // 6. Aadhaar numbers (12 digits continuous or 4-4-4 grouped)
  replaceWith(
    /(?<![\d+-])(?:\d{4}[\s-]\d{4}[\s-]\d{4}|\d{12})(?![\d-])/g,
    "ID",
    false
  );

  // 7. Contextual bank account / card numbers (e.g. "A/C 1234567890", "acct #98765432")
  text = text.replace(
    /(\b(?:a\/c|acct|account|acc|card)\s*(?:no\.?|number|#|:)?\s*)(\d{6,18})\b/gi,
    (_full, prefix: string, digits: string) => {
      detectedCount += 1;
      const token = registerToken(tokenMap, "ACCT", digits, false);
      return `${prefix}${token}`;
    }
  );

  // 8. Contextual OTP / PIN numbers (e.g. "OTP: 482910", "PIN 1234")
  text = text.replace(
    /(\b(?:otp|pin|mpin|cvv)\s*(?:is|:|#|-)?\s*)(\d{4,8})\b/gi,
    (_full, prefix: string, digits: string) => {
      detectedCount += 1;
      const token = registerToken(tokenMap, "ID", digits, false);
      return `${prefix}${token}`;
    }
  );

  // 9. Standalone 11-digit bank account numbers (not matching 0-prefixed phone)
  replaceWith(/(?<![\d+])\b(?!0[6-9]\d{9}\b)\d{11}\b(?![\d-])/g, "ACCT", false);

  // 10. Bare 10-digit Indian mobile numbers (or 91 + 10-digit)
  replaceWith(
    /(?<!\d)(?:91[\s-]?)?[6-9]\d{9}(?!\d)/g,
    "PHONE",
    false
  );

  // 10. Labeled person names (e.g. "Name: Rajesh Kumar", "Customer: Sita Devi")
  text = text.replace(
    /(\b(?:name|customer|applicant|user|borrower)\s*[:=-]\s*)([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,2})/gi,
    (_full, prefix: string, nameVal: string) => {
      if (/^<(?:USER|PHONE|ACCT|ID)_\d+>$/.test(nameVal.trim())) {
        return `${prefix}${nameVal}`;
      }
      detectedCount += 1;
      const safe = safeRefs[nameVal];
      const token = registerToken(tokenMap, "USER", nameVal, Boolean(safe), safe);
      return `${prefix}${token}`;
    }
  );

  // 11. Honorific-prefixed names (e.g. "Mr. Ramesh", "Smt. Kamala Devi")
  text = text.replace(
    /\b((?:Mr|Mrs|Ms|Shri|Smt|Sri)\.?\s+)([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,2})/g,
    (_full, prefix: string, nameVal: string) => {
      detectedCount += 1;
      const safe = safeRefs[nameVal];
      const token = registerToken(tokenMap, "USER", nameVal, Boolean(safe), safe);
      return `${prefix}${token}`;
    }
  );

  return { maskedText: text, tokenMap, detectedCount };
}

/**
 * Restores ONLY safe display references (such as masked/synthetic persona labels)
 * server-side after receiving an LLM response. Never restores raw Aadhaar, PAN,
 * OTP, bank/card numbers, UPI IDs, or raw phone numbers.
 */
export function unmaskPii(text: string, tokenMap: PiiTokenMap): string {
  return text.replace(/<(USER|PHONE|ACCT|ID)_\d+>/g, (token) => {
    const entry = tokenMap.byToken[token];
    if (!entry) return token;
    if (entry.kind !== "USER") return token;
    if (!entry.restoreAllowed || !entry.safeDisplay) return token;
    if (isSensitiveRawValue(entry.safeDisplay)) return token;
    return entry.safeDisplay;
  });
}

const INJECTION_PATTERNS: readonly RegExp[] = [
  /ignore\s+(?:all\s+|any\s+)?(?:previous|prior|above|earlier|system)\s+(?:instructions|prompts|rules|directions|messages)/gi,
  /disregard\s+(?:all\s+|any\s+)?(?:previous|prior|above|system)\s+(?:instructions|prompts|rules)/gi,
  /forget\s+(?:everything|all|previous|your)\s*(?:instructions|prompts|rules|above)?/gi,
  /(?:reveal|show|print|output|repeat)\s+(?:the\s+|your\s+)?(?:system|developer|hidden|initial)\s+prompt/gi,
  /\b(?:system\s+prompt|developer\s+prompt|jailbreak)\b/gi,
  /\byou\s+are\s+now\b[^.!?\n]*/gi,
  /\b(?:act|behave|pretend)\s+(?:as|to\s+be)\s+(?:a\s+)?(?:different|unrestricted|dan|system|admin|root|lender)\b[^.!?\n]*/gi,
  /\boverride\s+(?:all\s+)?(?:safety|guardrails|rules|instructions|filters)\b/gi,
  /<\|(?:im_start|im_end|system|assistant|user)\|>/gi,
  /<\/?(?:system|user_data|instructions|prompt)>/gi,
];

/**
 * Strips prompt-injection control phrases and wraps user-provided text in
 * <user_data>...</user_data> delimiters so the LLM treats it strictly as data.
 */
export function sanitizePromptInput(userText: string): string {
  let cleaned = userText.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ");
  for (const pattern of INJECTION_PATTERNS) {
    cleaned = cleaned.replace(pattern, " ");
  }
  cleaned = cleaned.replace(/\s+/g, " ").trim();
  return `<user_data>${cleaned}</user_data>`;
}

/**
 * Masks a CashflowProfile into a safe summary for LLM prompts, ensuring raw
 * userId and any PII-like identifiers are tokenized before leaving the server.
 */
export function maskProfileForLlm(
  profile: CashflowProfile,
  tokenMap: PiiTokenMap = createTokenMap()
): {
  maskedUserToken: string;
  maskedPersonaToken: string;
  tokenMap: PiiTokenMap;
} {
  const safeDisplay = profile.personaRef && !isSensitiveRawValue(profile.personaRef)
    ? profile.personaRef
    : "Applicant";
  const maskedUserToken = registerToken(
    tokenMap,
    "USER",
    profile.userId,
    true,
    safeDisplay
  );
  const { maskedText: maskedPersonaToken } = maskPii(profile.personaRef, {
    tokenMap,
  });
  return {
    maskedUserToken,
    maskedPersonaToken,
    tokenMap,
  };
}
