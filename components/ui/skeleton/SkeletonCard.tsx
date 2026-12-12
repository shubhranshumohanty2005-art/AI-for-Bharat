"use client";

import React from "react";
import { Skeleton } from "./Skeleton";

/**
 * Card-shaped placeholder that reserves the same footprint as a real card:
 * a header line + a body block (pulse) + optional footer chip.
 * Fixed dimensions keep CLS under 0.05.
 */
interface SkeletonCardProps {
  titleWidth?: number | string;
  bodyHeight?: number | string;
  rows?: number;
  withFooter?: boolean;
  className?: string;
}

export function SkeletonCard({
  titleWidth = "60%",
  bodyHeight = 90,
  rows = 3,
  withFooter = false,
  className = "",
}: SkeletonCardProps) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-card border border-brand-blue/10 bg-brand-surface shadow-sm dark:border-sky-300/20 p-5 space-y-4 ${className}`}
    >
      <Skeleton width={titleWidth} height={18} radius="control" />
      <div className="space-y-2">
        {Array.from({ length: rows }).map((_, i) => (
          <Skeleton
            key={i}
            width={[0.9, 0.55, 0.75][i % 3]!}
            height={14}
            radius="sm"
          />
        ))}
      </div>
      <div className="h-full" style={{ height: typeof bodyHeight === "number" ? `${bodyHeight}px` : bodyHeight }} />
      {withFooter && (
        <div className="flex items-center gap-2">
          <Skeleton width="35%" height={12} radius="sm" />
          <Skeleton width="18%" height={12} radius="sm" />
        </div>
      )}
    </div>
  );
}
