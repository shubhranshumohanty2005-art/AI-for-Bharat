"use client";

import React from "react";
import { t } from "@/lib/i18n";
import type { Lang } from "@/lib/contracts";

/**
 * Wrapper that exposes the loading state to assistive technology.
 *
 * - Sets `aria-busy="true"` on the wrapper.
 * - Renders a visually hidden translated "Loading…" status (from i18n) so
 *   screen readers announce progress without announcing every skeleton block.
 * - Children are expected to be skeleton components (`aria-hidden="true"`).
 */
interface SkeletonGroupProps {
  children: React.ReactNode;
  /** Current language for the screen-reader label (defaults to "en"). */
  lang?: Lang;
  /** Override the busy label. */
  label?: string;
  className?: string;
}

export function SkeletonGroup({ children, lang = "en", label, className }: SkeletonGroupProps) {
  const busyLabel = label ?? t(lang, "loading");
  return (
    <div
      aria-busy="true"
      className={`skeleton-group ${className}`}
    >
      <span className="sr-only">{busyLabel}</span>
      {children}
    </div>
  );
}
