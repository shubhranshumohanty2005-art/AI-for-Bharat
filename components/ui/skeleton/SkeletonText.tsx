"use client";

import React from "react";
import { Skeleton } from "./Skeleton";

/**
 * A paragraph of skeleton text lines.
 * Each line uses a different width so the skeleton reads like real copy.
 * Pass `lines` to control count; widths are pseudo-randomised per line index.
 */
interface SkeletonTextProps {
  lines?: number;
  lineHeight?: number | string;
  gap?: number | string;
  radius?: "none" | "sm" | "control" | "card" | "full";
  className?: string;
}

const WIDTH_RATIOS = [0.95, 0.6, 0.8, 0.45, 0.7, 0.5, 0.85, 0.35];

export function SkeletonText({
  lines = 3,
  lineHeight = 20,
  gap = 6,
  radius = "control",
  className = "",
}: SkeletonTextProps) {
  return (
    <div
      aria-hidden="true"
      className={`skeleton-text space-y-${gap === 6 ? "1.5" : Math.round(Number(gap) / 4)} ${className}`}
      style={{ gap: typeof gap === "number" ? `${gap}px` : gap }}
    >
      {Array.from({ length: lines }).map((_, i) => {
        const width = WIDTH_RATIOS[i % WIDTH_RATIOS.length];
        return (
          <Skeleton
            key={i}
            width={width!}
            height={typeof lineHeight === "number" ? `${lineHeight}px` : lineHeight}
            radius={radius}
          />
        );
      })}
    </div>
  );
}
