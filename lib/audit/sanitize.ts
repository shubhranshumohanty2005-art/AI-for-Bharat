import { createHash } from "node:crypto";

const SENSITIVE_KEY_PATTERN =
  /^(phone|mobile|aadhaar|pan|email|accountnumber|account_number|upi|upiid|upi_id|token|idtoken|privatekey|private_key|password|secret|rawtransactions|raw_transactions|transactions|audio|audiobuffer)$/i;

/**
 * Masks actor identifiers so raw UIDs, phones, or emails are never stored in audit_log.
 */
export function maskActorRef(raw: string | null | undefined): string {
  if (!raw || raw.trim().length === 0) {
    return "anon_***";
  }
  const value = raw.trim();
  // Already masked (e.g. usr_***d1, off_***d1, adm_***d1, sys_***00)
  if (/^[a-z]{3}_\*\*\*[a-z0-9]{2}$/i.test(value)) {
    return value;
  }
  if (value.length <= 4) {
    return `***${value.slice(-1)}`;
  }
  const prefix = value.slice(0, 3);
  const suffix = value.slice(-2);
  return `${prefix}***${suffix}`;
}

export function maskTextPii(text: string): string {
  return text
    // Email addresses
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "<EMAIL_MASKED>")
    // PAN numbers (e.g. ABCDE1234F)
    .replace(/\b[A-Z]{5}[0-9]{4}[A-Z]\b/g, "<PAN_MASKED>")
    // 12-digit Aadhaar (with or without spaces/hyphens)
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, "<AADHAAR_MASKED>")
    // 10-digit Indian mobile numbers (with optional +91 / 0)
    .replace(/(?:\+91[\s-]?|0)?\b[6-9]\d{9}\b/g, "<PHONE_MASKED>")
    // UPI IDs (word@bankhandle)
    .replace(/\b[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}\b/g, "<UPI_MASKED>");
}

export function sanitizeMetadata(
  input: Record<string, unknown> | undefined | null,
  depth = 0
): Record<string, unknown> {
  if (!input || depth > 4) {
    return {};
  }
  const clean: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(input)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      clean[key] = "[REDACTED]";
      continue;
    }
    if (typeof val === "string") {
      clean[key] = maskTextPii(val).slice(0, 300);
    } else if (typeof val === "number" || typeof val === "boolean" || val === null) {
      clean[key] = val;
    } else if (Array.isArray(val)) {
      clean[key] = val.slice(0, 20).map((item) => {
        if (typeof item === "string") return maskTextPii(item).slice(0, 120);
        if (item && typeof item === "object") {
          return sanitizeMetadata(item as Record<string, unknown>, depth + 1);
        }
        return item;
      });
    } else if (typeof val === "object") {
      clean[key] = sanitizeMetadata(val as Record<string, unknown>, depth + 1);
    }
  }
  return clean;
}

export function sha256Hex(payload: unknown): string {
  const serialized = typeof payload === "string" ? payload : JSON.stringify(payload ?? null);
  return createHash("sha256").update(serialized).digest("hex");
}
