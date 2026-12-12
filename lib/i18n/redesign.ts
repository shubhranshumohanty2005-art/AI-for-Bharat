import type { Lang } from "@/lib/contracts";
import { notifyLocaleLoaded, subscribeLocaleLoaded } from "./events";
import { EN, type RedesignCopy } from "./redesign-en";

export type { RedesignCopy } from "./redesign-en";

export const REDESIGN_COPY: Record<Lang, RedesignCopy> = {
  en: EN,
  hi: EN,
  or: EN,
};

const loadedRedesignLocales = new Set<Lang>(["en"]);
const inflightRedesignLoads = new Map<Lang, Promise<void>>();

/**
 * Lazily loads the redesign copy module for `hi` or `or` on demand.
 */
export async function ensureRedesignLocale(lang: Lang): Promise<void> {
  if (lang !== "hi" && lang !== "or") return;
  if (loadedRedesignLocales.has(lang)) return;

  const existing = inflightRedesignLoads.get(lang);
  if (existing) return existing;

  const promise = (async () => {
    try {
      if (lang === "hi") {
        const mod = await import("./redesign-hi");
        REDESIGN_COPY.hi = mod.HI;
      } else {
        const mod = await import("./redesign-or");
        REDESIGN_COPY.or = mod.OR;
      }
      loadedRedesignLocales.add(lang);
      notifyLocaleLoaded();
    } finally {
      inflightRedesignLoads.delete(lang);
    }
  })();

  inflightRedesignLoads.set(lang, promise);
  return promise;
}

/**
 * Preloads all redesign locale chunks (useful for tests or eager warm-up).
 */
export async function preloadRedesignLocales(): Promise<void> {
  await Promise.all([ensureRedesignLocale("hi"), ensureRedesignLocale("or")]);
}

export function getRedesignCopy(lang: Lang): RedesignCopy {
  if (
    (lang === "hi" || lang === "or") &&
    !loadedRedesignLocales.has(lang) &&
    typeof window !== "undefined"
  ) {
    void ensureRedesignLocale(lang);
  }
  return REDESIGN_COPY[lang] ?? EN;
}

export { subscribeLocaleLoaded };
