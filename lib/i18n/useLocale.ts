"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { Lang } from "@/lib/contracts";
import { ensureAllLocales } from "./index";
import { getLocaleVersion, subscribeLocaleLoaded } from "./events";

const getServerLocaleVersion = () => 0;

/**
 * Subscribes a React component to dynamic locale bundle loads.
 */
export function useLocaleVersion(): number {
  return useSyncExternalStore(
    subscribeLocaleLoaded,
    getLocaleVersion,
    getServerLocaleVersion
  );
}

/**
 * Ensures all locale chunks (i18n JSON, UI extras, redesign copy) for `lang` are loaded
 * and triggers a seamless re-render when the dynamic chunk finishes loading.
 */
export function useLocaleLoaded(lang: Lang): number {
  const version = useLocaleVersion();

  useEffect(() => {
    if (lang !== "en") {
      void ensureAllLocales(lang);
    }
  }, [lang]);

  return version;
}
