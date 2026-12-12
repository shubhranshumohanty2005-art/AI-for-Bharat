import { beforeAll, describe, expect, it } from "vitest";
import {
  CASE_STATUSES,
  CONSENT_SCOPES,
  LANGS,
  ReasonCode,
  type ScoreBand,
} from "@/lib/contracts";
import {
  dictionaries,
  formatSmsSummary,
  getBandLabel,
  getReasonLabel,
  getStatusLabel,
  getSyncLabel,
  preloadAllLocales,
  t,
} from "@/lib/i18n";
import {
  getRedesignCopy,
  preloadRedesignLocales,
} from "@/lib/i18n/redesign";
import { getUiExtras, preloadUiLocales } from "@/lib/i18n/ui";

beforeAll(async () => {
  await Promise.all([
    preloadAllLocales(),
    preloadRedesignLocales(),
    preloadUiLocales(),
  ]);
});

function flattenKeys(obj: unknown, prefix = ""): string[] {
  if (obj === null || typeof obj !== "object" || Array.isArray(obj)) {
    return prefix ? [prefix] : [];
  }
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...flattenKeys(v, next));
    } else {
      keys.push(next);
    }
  }
  return keys.sort();
}

function flattenEntries(
  obj: unknown,
  prefix = ""
): Array<[string, unknown]> {
  if (obj === null || typeof obj !== "object" || Array.isArray(obj)) {
    return prefix ? [[prefix, obj]] : [];
  }
  const entries: Array<[string, unknown]> = [];
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === "object" && !Array.isArray(v)) {
      entries.push(...flattenEntries(v, next));
    } else {
      entries.push([next, v]);
    }
  }
  return entries;
}

describe("i18n dictionaries and helpers", () => {
  it("has 100% matching key trees across en.json, hi.json, and or.json", () => {
    const enKeys = flattenKeys(dictionaries.en);
    const hiKeys = flattenKeys(dictionaries.hi);
    const orKeys = flattenKeys(dictionaries.or);

    expect(enKeys.length).toBeGreaterThan(50);

    const missingInHi = enKeys.filter((k) => !hiKeys.includes(k));
    const extraInHi = hiKeys.filter((k) => !enKeys.includes(k));
    expect(missingInHi).toEqual([]);
    expect(extraInHi).toEqual([]);

    const missingInOr = enKeys.filter((k) => !orKeys.includes(k));
    const extraInOr = orKeys.filter((k) => !enKeys.includes(k));
    expect(missingInOr).toEqual([]);
    expect(extraInOr).toEqual([]);
  });

  it("has non-empty string values for every key in all 3 languages", () => {
    const allKeys = flattenKeys(dictionaries.en);
    for (const lang of LANGS) {
      for (const key of allKeys) {
        const value = t(lang, key);
        expect(value, `Missing or empty translation for ${lang}:${key}`).not.toBe(key);
        expect(value.trim().length, `Blank value for ${lang}:${key}`).toBeGreaterThan(0);
      }
    }
  });

  it("covers all 10 ReasonCodes in all 3 languages", () => {
    const codes = Object.values(ReasonCode);
    expect(codes).toHaveLength(10);

    for (const lang of LANGS) {
      for (const code of codes) {
        const label = getReasonLabel(lang, code);
        expect(label).not.toBe(code);
        expect(label).not.toBe(`reasons.${code}`);
        expect(label.trim().length).toBeGreaterThan(5);
      }
    }
  });

  it("covers all 9 CaseStatuses in all 3 languages", () => {
    expect(CASE_STATUSES).toHaveLength(9);

    for (const lang of LANGS) {
      for (const status of CASE_STATUSES) {
        const label = getStatusLabel(lang, status);
        expect(label).not.toBe(status);
        expect(label).not.toBe(`statuses.${status}`);
        expect(label.trim().length).toBeGreaterThan(1);
      }
    }
  });

  it("covers all score bands, consent scopes, sync labels, and disclaimer in all 3 languages", () => {
    const bands: ScoreBand[] = ["EARLY", "BUILDING", "READY", "STRONG"];
    const syncStates = ["idle", "saved-offline", "sending", "sent", "failed"] as const;

    for (const lang of LANGS) {
      for (const band of bands) {
        expect(getBandLabel(lang, band)).not.toBe(band);
      }
      for (const scope of CONSENT_SCOPES) {
        expect(t(lang, `consent.scopes.${scope}.label`)).not.toContain("consent.scopes");
        expect(t(lang, `consent.scopes.${scope}.description`)).not.toContain("consent.scopes");
      }
      for (const s of syncStates) {
        expect(getSyncLabel(lang, s)).not.toBe(s);
      }
    }

    expect(t("en", "disclaimer.banner")).toBe(
      "Illustrative Cash-Flow Readiness (synthetic data)"
    );
    expect(t("en", "sync.saved-offline")).toBe(
      "Saved on phone, will send when network returns"
    );
    expect(t("en", "sync.sending")).toBe("Sending...");
    expect(t("en", "sync.sent")).toBe("Sent");
    expect(t("en", "sync.failed")).toBe("Could not send, tap to retry");
  });

  it("interpolates variables cleanly", () => {
    const retained = t("en", "consent.retentionText", { days: 90 });
    expect(retained).toContain("90");
    expect(retained).not.toContain("{{days}}");

    const assisted = t("hi", "assisted.bannerDesc", {
      helperId: "H-102",
      centreCode: "OD-CTC-01",
    });
    expect(assisted).toContain("H-102");
    expect(assisted).toContain("OD-CTC-01");
  });

  it("formats SMS summary strictly <= 300 chars in all 3 languages", () => {
    const bands: (ScoreBand | null)[] = ["EARLY", "BUILDING", "READY", "STRONG", null];

    for (const lang of LANGS) {
      for (const band of bands) {
        for (const status of CASE_STATUSES) {
          const sms = formatSmsSummary(lang, {
            caseId: "550e8400-e29b-41d4-a716-446655440000",
            band,
            score: band ? 74 : null,
            status,
          });
          expect(sms.length).toBeLessThanOrEqual(300);
          expect(sms.length).toBeGreaterThan(20);
        }
      }

      // Even with pathologically long custom inputs, strictly <= 300 chars
      const longSms = formatSmsSummary(lang, {
        caseId: "C".repeat(250),
        band: "STRONG",
        score: 95,
        status: "INFO_REQUESTED",
      });
      expect(longSms.length).toBeLessThanOrEqual(300);
    }
  });
});

describe("redesign and UI locale completeness", () => {
  it("keeps redesign copy key trees aligned across en, hi, and or", () => {
    const enKeys = flattenKeys(getRedesignCopy("en"));
    expect(enKeys.length).toBeGreaterThan(100);
    expect(flattenKeys(getRedesignCopy("hi"))).toEqual(enKeys);
    expect(flattenKeys(getRedesignCopy("or"))).toEqual(enKeys);
  });

  it("keeps UI extra key trees aligned across en, hi, and or", () => {
    const enKeys = flattenKeys(getUiExtras("en"));
    expect(enKeys.length).toBeGreaterThan(50);
    expect(flattenKeys(getUiExtras("hi"))).toEqual(enKeys);
    expect(flattenKeys(getUiExtras("or"))).toEqual(enKeys);
  });

  it("translates every auth and staff-portal redesign string for hi and or", () => {
    const allowSame = new Set([
      "auth.countryCode",
      "auth.emailPlaceholder",
      "auth.mobilePlaceholder",
      "portals.workEmailPlaceholderAdmin",
      "portals.workEmailPlaceholderOfficer",
    ]);
    const enEntries = flattenEntries(getRedesignCopy("en")).filter(
      ([key, value]) =>
        typeof value === "string" &&
        (key.startsWith("auth.") || key.startsWith("portals."))
    );

    for (const lang of ["hi", "or"] as const) {
      const localized = new Map(flattenEntries(getRedesignCopy(lang)));
      const untranslated = enEntries
        .filter(([key, value]) => {
          if (allowSame.has(key)) return false;
          return localized.get(key) === value;
        })
        .map(([key]) => key);
      expect(untranslated, `Untranslated ${lang} auth/portal keys`).toEqual([]);
    }
  });
});
