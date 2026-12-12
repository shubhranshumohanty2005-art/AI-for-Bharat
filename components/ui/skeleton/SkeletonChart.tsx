"use client";

import React from "react";
import { Skeleton } from "./Skeleton";
import { SkeletonCircle } from "./SkeletonCircle";

/**
 * Chart placeholders: score ring and bar chart.
 * Fixed dimensions match the real charts so there is no layout shift.
 */
interface SkeletonChartProps {
  variant?: "ring" | "bar";
  className?: string;
}

export function SkeletonChart({ variant = "ring", className = "" }: SkeletonChartProps) {
  if (variant === "bar") {
    return (
      <div
        aria-hidden="true"
        data-testid="skeleton-chart"
        className={`rounded-control border border-brand-blue/15 bg-brand-surface p-6 shadow-sm dark:border-sky-300/20 space-y-2 ${className}`}
        style={{ height: "280px" }}
      >
        <Skeleton width="100%" height={18} radius="control" />
        <div className="mt-3 flex h-28 items-end gap-1.5">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <Skeleton
              key={i}
              width={[0.45, 0.7, 0.5, 0.8, 0.55, 0.65, 0.4, 0.75][i % 8]!}
              height="100%"
              radius="sm"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      data-testid="skeleton-chart"
      className={`rounded-control border border-brand-blue/15 bg-brand-surface p-6 shadow-sm dark:border-sky-300/20 flex flex-col items-center gap-4 ${className}`}
      style={{ height: "260px" }}
    >
      <Skeleton width="100%" height={18} radius="control" />
      <div className="flex items-center gap-4">
        <SkeletonCircle size={104} />
        <div className="flex flex-col items-center gap-2">
          <Skeleton width="40%" height={14} radius="sm" />
          <Skeleton width="25%" height={12} radius="sm" />
        </div>
      </div>
    </div>
  );
}
