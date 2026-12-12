"use client";

import React from "react";

/**
 * Base skeleton block.
 *
 * - Shimmer uses only `transform`/`opacity` (composited, no layout/paint thrash).
 * - `aria-hidden` by default (screen readers hear the SkeletonGroup label).
 * - Colours derive from CSS design tokens so it matches light and dark mode.
 * - `prefers-reduced-motion` freezes the shimmer into a static placeholder.
 * - Fixed `width`/`height` keep CLS under 0.05 by reserving exact layout space.
 */
interface SkeletonProps {
  /** Width in px (fixed to reserve layout space and avoid CLS). */
  width: string | number;
  /** Height in px (fixed to reserve layout space and avoid CLS). */
  height: string | number;
  /** Border radius (default `rounded-control`). */
  radius: "none" | "sm" | "control" | "card" | "full";
  /** When true, pulse instead of shimmer (good for small repeated chips). */
  pulse?: boolean;
  className?: string;
  style?: React.CSSProperties;
  /** Stable test identifier. */
  testId?: string;
}

const RADIUS_CLASSES: Record<SkeletonProps["radius"], string> = {
  none: "rounded-none",
  sm: "rounded-sm",
  control: "rounded-control",
  card: "rounded-card",
  full: "rounded-full",
};

export function Skeleton({
  width,
  height,
  radius = "control",
  pulse = false,
  className = "",
  style,
  testId = "skeleton-block",
}: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      data-testid={testId}
      className={[
        "skeleton-block",
        pulse ? "animate-pulse" : "animate-shimmer",
        RADIUS_CLASSES[radius],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      style={{
        width: typeof width === "number" ? `${width}px` : width as string,
        height: typeof height === "number" ? `${height}px` : height as string,
        ...style,
      }}
    />
  );
}
