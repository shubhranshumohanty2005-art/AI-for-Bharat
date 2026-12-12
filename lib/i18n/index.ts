import type { CaseStatus, Lang, ReasonCode, ScoreBand, SyncStatus } from "@/lib/contracts";
import en from "./en.json";
import {
  getLocaleVersion,
  notifyLocaleLoaded,
  subscribeLocaleLoaded,
} from "./events";

export type Dictionary = typeof en;

export const dictionaries: Record<Lang, Dictionary> = {
  en,
  hi: en,
  or: en,
};

const loadedI18nLocales = new Set<Lang>(["en"]);
const inflightI18nLoads = new Map<Lang, Promise<void>>();

export {
  getLocaleVersion,
  subscribeLocaleLoaded,
  subscribeLocaleLoaded as subscribeI18n,
};

/**
 * Lazily loads the JSON dictionary for `hi` or `or` on demand.
 */
export async function ensureI18nLocale(lang: Lang): Promise<void> {
  const safeLang = resolveLang(lang);
  if (safeLang === "en" || loadedI18nLocales.has(safeLang)) {
    return;
  }

  const existing = inflightI18nLoads.get(safeLang);
  if (existing) {
    return existing;
  }

  const promise = (async () => {
    try {
      const mod =
        safeLang === "hi"
          ? await import("./hi.json")
          : await import("./or.json");
      dictionaries[safeLang] = (mod.default ?? mod) as Dictionary;
      loadedI18nLocales.add(safeLang);
      notifyLocaleLoaded();
    } finally {
      inflightI18nLoads.delete(safeLang);
    }
  })();

  inflightI18nLoads.set(safeLang, promise);
  return promise;
}

/**
 * Preloads all i18n JSON dictionaries (useful for tests or eager warm-up).
 */
export async function preloadAllLocales(): Promise<void> {
  await Promise.all([ensureI18nLocale("hi"), ensureI18nLocale("or")]);
}

/**
 * Ensures core i18n JSON, UI extras, and redesign copy for `lang` are all loaded.
 */
export async function ensureAllLocales(lang: Lang): Promise<void> {
  const safeLang = resolveLang(lang);
  if (safeLang === "en") return;
  await Promise.all([
    ensureI18nLocale(safeLang),
    import("./ui").then((m) => m.ensureUiLocale(safeLang)),
    import("./redesign").then((m) => m.ensureRedesignLocale(safeLang)),
  ]);
}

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
 * Falls back to English and then the key itself if missing, and triggers lazy locale load in browsers.
 */
export function t(lang: Lang, key: string, vars?: TranslationVars): string {
  const safeLang = resolveLang(lang);
  if (
    safeLang !== "en" &&
    !loadedI18nLocales.has(safeLang) &&
    typeof window !== "undefined"
  ) {
    void ensureI18nLocale(safeLang);
  }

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
