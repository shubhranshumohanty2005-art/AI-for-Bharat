"use client";

import React from "react";

export interface ScoreGaugeProps {
  /** Score out of 100. Clamped + rounded; invalid input safely renders 0. */
  score: number | null | undefined;
  /** HTML label rendered below the SVG (max two lines, centered). */
  label?: string;
  /** Accessible name for the meter. */
  ariaLabel?: string;
  /** Template for translated aria-valuetext. `{score}` is replaced. */
  valuetextTemplate?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  /** Render matching skeleton with identical dimensions. */
  loading?: boolean;
}

/** Shared semicircle path: radius 80, both ends on the y=100 baseline. */
export const GAUGE_PATH = "M 20 100 A 80 80 0 0 1 180 100";
export const GAUGE_VIEWBOX = "0 0 200 120";
export const GAUGE_STROKE = 16;
export const GAUGE_PATH_LENGTH = 100;

const SIZES: Record<NonNullable<ScoreGaugeProps["size"]>, string> = {
  sm: "120px",
  md: "160px",
  lg: "240px",
};

/** Clamp + round to integer 0-100; NaN / invalid / out-of-range safe. */
export function clampScore(value: unknown): number {
  if (value === null || value === undefined) return 0;
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function fillToken(clamped: number): string {
  if (clamped < 50) return "var(--gauge-fill-low)";
  if (clamped < 80) return "var(--gauge-fill-mid)";
  return "var(--gauge-fill-high)";
}

function formatValuetext(template: string, clamped: number): string {
  return template.replace(/\{score\}/g, String(clamped)).replace(/\{max\}/g, "100");
}

export function ScoreGauge({
  score,
  label,
  ariaLabel,
  valuetextTemplate,
  size = "md",
  className,
  loading = false,
}: ScoreGaugeProps) {
  const clamped = clampScore(score);
  const sizeClass = `score-gauge-${size}`;
  const width = SIZES[size];

  if (loading) {
    return (
      <div
        className={`score-gauge ${sizeClass} score-gauge-loading ${className ?? ""}`.trim()}
        style={{ width }}
        data-testid="score-gauge-skeleton"
      >
        {/* Inline ring skeleton — same semicircle geometry as SkeletonChart ring */}
        <svg
          viewBox={GAUGE_VIEWBOX}
          width="100%"
          preserveAspectRatio="xMidYMid meet"
          data-testid="skeleton-chart-ring"
          aria-hidden="true"
          className="score-gauge-skeleton-svg"
        >
          <path
            d={GAUGE_PATH}
            fill="none"
            stroke="var(--gauge-track, var(--skeleton-base))"
            strokeWidth={GAUGE_STROKE}
            strokeLinecap="round"
            pathLength={GAUGE_PATH_LENGTH}
          />
          <path
            className="skeleton-chart-shimmer-path"
            d={GAUGE_PATH}
            fill="none"
            stroke="var(--skeleton-shadow, var(--color-brand-muted))"
            strokeWidth={GAUGE_STROKE}
            strokeLinecap="round"
            pathLength={GAUGE_PATH_LENGTH}
            strokeDasharray="30 100"
          />
          <rect x={88} y={78} width={24} height={12} rx={4} className="skeleton-chart-number" />
          <rect x={92} y={98} width={16} height={8} rx={3} className="skeleton-chart-number" />
        </svg>
        <div className="skeleton-block score-gauge-skeleton-label" aria-hidden="true" />
      </div>
    );
  }

  const accessibleName = ariaLabel ?? label ?? "Score";
  const valuetext = formatValuetext(valuetextTemplate ?? "{score} out of 100", clamped);

  return (
    <div
      className={`score-gauge ${sizeClass} ${className ?? ""}`.trim()}
      style={{ width }}
      data-testid="score-gauge"
    >
      <svg
        viewBox={GAUGE_VIEWBOX}
        width="100%"
        preserveAspectRatio="xMidYMid meet"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
        aria-valuetext={valuetext}
        aria-label={accessibleName}
        data-testid="score-gauge-svg"
      >
        {/* Track */}
        <path
          data-testid="score-gauge-track"
          d={GAUGE_PATH}
          fill="none"
          stroke="var(--gauge-track)"
          strokeWidth={GAUGE_STROKE}
          strokeLinecap="round"
          pathLength={GAUGE_PATH_LENGTH}
          aria-hidden="true"
        />
        {/* Progress — rendered only when score > 0; full coverage at 100 */}
        {clamped > 0 && (
          <path
            data-testid="score-gauge-progress"
            className="score-gauge-progress"
            d={GAUGE_PATH}
            fill="none"
            stroke={fillToken(clamped)}
            strokeWidth={GAUGE_STROKE}
            strokeLinecap="round"
            pathLength={GAUGE_PATH_LENGTH}
            strokeDasharray={`${clamped} ${GAUGE_PATH_LENGTH}`}
            aria-hidden="true"
          />
        )}
        {/* Number */}
        <text
          x={100}
          y={88}
          textAnchor="middle"
          className="score-gauge-number"
          aria-hidden="true"
        >
          {clamped}
        </text>
        {/* /100 */}
        <text
          x={100}
          y={108}
          textAnchor="middle"
          className="score-gauge-of100"
          aria-hidden="true"
        >
          /100
        </text>
      </svg>
      {label && (
        <p className="score-gauge-label" data-testid="score-gauge-label">
          {label}
        </p>
      )}
    </div>
  );
}
