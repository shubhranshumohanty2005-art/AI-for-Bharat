"use client";

import React from "react";
import { Skeleton } from "./Skeleton";

/**
 * Chart placeholders: score ring and bar chart.
 * Fixed dimensions match the real charts so there is no layout shift.
 */
interface SkeletonChartProps {
  variant?: "ring" | "bar";
  className?: string;
  /** Ring variant: match ScoreGauge size (CSS width only). */
  size?: "sm" | "md" | "lg";
}

/* Same semicircle geometry as ScoreGauge */
const GAUGE_PATH = "M 20 100 A 80 80 0 0 1 180 100";
const GAUGE_VIEWBOX = "0 0 200 120";
const GAUGE_STROKE = 16;

const SIZES: Record<"sm" | "md" | "lg", string> = {
  sm: "120px",
  md: "160px",
  lg: "240px",
};

export function SkeletonChart({ variant = "ring", className = "", size = "md" }: SkeletonChartProps) {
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
      className={`skeleton-chart skeleton-chart-ring ${className}`}
      style={{ width: SIZES[size] }}
    >
      <svg
        viewBox={GAUGE_VIEWBOX}
        width="100%"
        height="auto"
        preserveAspectRatio="xMidYMid meet"
        data-testid="skeleton-chart-ring"
      >
        {/* Track + shimmer share the ScoreGauge semicircle */}
        <path
          d={GAUGE_PATH}
          fill="none"
          stroke="var(--gauge-track, var(--skeleton-base))"
          strokeWidth={GAUGE_STROKE}
          strokeLinecap="round"
          pathLength={100}
        />
        <path
          className="skeleton-chart-shimmer-path"
          d={GAUGE_PATH}
          fill="none"
          stroke="var(--skeleton-shadow, var(--color-brand-muted))"
          strokeWidth={GAUGE_STROKE}
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray="30 100"
        />
        <rect x={88} y={78} width={24} height={12} rx={4} className="skeleton-chart-number" />
        <rect x={92} y={98} width={16} height={8} rx={3} className="skeleton-chart-number" />
      </svg>
      <div className="skeleton-chart-label" style={{ marginTop: "4px" }}>
        <Skeleton width="80%" height={12} radius="sm" />
      </div>
    </div>
  );
}
