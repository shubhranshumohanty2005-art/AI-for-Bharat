import type { CaseStatus, Lang, ReasonCode, ScoreBand, SyncStatus } from "@/lib/contracts";
import en from "./en.json";
import hi from "./hi.json";
import or from "./or.json";

export type Dictionary = typeof en;

export const dictionaries: Record<Lang, Dictionary> = {
  en,
  hi,
  or,
};

export type TranslationVars = Record<string, string | number | boolean | null | undefined>;

const SMS_MAX_CHARS = 300;

function resolveLang(lang: Lang | string | undefined): Lang {
  if (lang === "hi" || lang === "or" || lang === "en") {
    return lang;
  }
  return "en";
}

function lookupNested(obj: unknown, key: string): string | undefined {
  const parts = key.split(".");
  let current: unknown = obj;
  for (const part of parts) {
    if (current === null || typeof current !== "object" || Array.isArray(current)) {
      return undefined;
    }
    const record = current as Record<string, unknown>;
    if (!Object.prototype.hasOwnProperty.call(record, part)) {
      return undefined;
    }
    current = record[part];
  }
  return typeof current === "string" ? current : undefined;
}

function interpolate(template: string, vars?: TranslationVars): string {
  if (!vars) {
    return template;
  }
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, name: string) => {
    const val = vars[name];
    if (val === undefined || val === null) {
      return "";
    }
    return String(val);
  });
}

/**
 * Look up a dot-separated translation key for the given language with optional {{var}} interpolation.
 * Falls back to English and then the key itself if missing.
 */
export function t(lang: Lang, key: string, vars?: TranslationVars): string {
  const safeLang = resolveLang(lang);
  const raw =
    lookupNested(dictionaries[safeLang], key) ??
    lookupNested(dictionaries.en, key);

  if (raw === undefined) {
    return key;
  }
  return interpolate(raw, vars);
}

/**
 * Return the localized plain-language explanation for a ReasonCode.
 */
export function getReasonLabel(lang: Lang, code: ReasonCode | string): string {
  const key = `reasons.${code}`;
  const value = t(lang, key);
  return value === key ? String(code) : value;
}

/**
 * Return the localized label for a CaseStatus.
 */
export function getStatusLabel(lang: Lang, status: CaseStatus | string): string {
  const key = `statuses.${status}`;
  const value = t(lang, key);
  return value === key ? String(status) : value;
}

/**
 * Return the localized label for a ScoreBand.
 */
export function getBandLabel(lang: Lang, band: ScoreBand | string): string {
  const key = `bands.${band}.label`;
  const value = t(lang, key);
  return value === key ? String(band) : value;
}

/**
 * Return the localized label for a SyncStatus.
 */
export function getSyncLabel(lang: Lang, status: SyncStatus | string): string {
  const key = `sync.${status}`;
  const value = t(lang, key);
  return value === key ? String(status) : value;
}

export interface SmsSummaryInput {
  band: ScoreBand | string | null;
  score: number | null;
  status: CaseStatus | string;
  caseId: string;
}

/**
 * Format a localized SMS-ready case summary strictly <= 300 characters.
 */
export function formatSmsSummary(lang: Lang, input: SmsSummaryInput): string {
  const safeLang = resolveLang(lang);
  const bandLabel = input.band ? getBandLabel(safeLang, input.band) : t(safeLang, "bands.EARLY.label");
  const statusLabel = getStatusLabel(safeLang, input.status);
  const shortCaseId =
    input.caseId.length > 16 ? `${input.caseId.slice(0, 8)}...${input.caseId.slice(-4)}` : input.caseId;

  const hasScore = typeof input.score === "number" && Number.isFinite(input.score);
  const templateKey = hasScore ? "sms.template" : "sms.templateNoScore";
  const formatted = t(safeLang, templateKey, {
    caseId: shortCaseId,
    band: bandLabel,
    score: hasScore ? Math.round(input.score as number) : "",
    status: statusLabel,
  });

  if (formatted.length <= SMS_MAX_CHARS) {
    return formatted;
  }
  return `${formatted.slice(0, SMS_MAX_CHARS - 3)}...`;
}
