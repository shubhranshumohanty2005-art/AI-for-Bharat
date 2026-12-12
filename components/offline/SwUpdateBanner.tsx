"use client";

import React from "react";
import { RefreshCw } from "lucide-react";
import type { Lang } from "@/lib/contracts";
import { useSwUpdate } from "@/lib/offline/useSwUpdate";

const SW_BANNER_COPY: Record<
  Lang,
  { newVersionAvailable: string; refreshNow: string }
> = {
  en: {
    newVersionAvailable: "A new version of CreditSetu Lite is available.",
    refreshNow: "Refresh",
  },
  hi: {
    newVersionAvailable: "CreditSetu Lite का नया संस्करण उपलब्ध है।",
    refreshNow: "रीफ़्रेश करें",
  },
  or: {
    newVersionAvailable: "CreditSetu Lite ର ନୂଆ ସଂସ୍କରଣ ଉପଲବ୍ଧ।",
    refreshNow: "ରିଫ୍ରେସ୍ କରନ୍ତୁ",
  },
};

export function SwUpdateBanner({ lang = "en" }: { lang?: Lang }) {
  const { updateAvailable, applyUpdate } = useSwUpdate();

  if (!updateAvailable) {
    return null;
  }

  const copy = SW_BANNER_COPY[lang] ?? SW_BANNER_COPY.en;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex max-w-sm items-center justify-between gap-3 rounded-card border-2 border-brand-saffron bg-brand-blue px-4 py-3 text-white shadow-xl"
    >
      <span className="text-xs font-bold leading-snug">
        {copy.newVersionAvailable}
      </span>
      <button
        type="button"
        onClick={applyUpdate}
        className="inline-flex min-h-touch shrink-0 items-center gap-1.5 rounded-control bg-brand-saffron px-3 py-1.5 text-xs font-extrabold text-brand-blue-dark transition hover:bg-brand-saffron-light focus:outline-none focus:ring-2 focus:ring-white"
      >
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{copy.refreshNow}</span>
      </button>
    </div>
  );
}
