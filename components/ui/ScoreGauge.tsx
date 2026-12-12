"use client";

import React from "react";

interface ScoreGaugeProps {
  score: number | null | undefined;
  label?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  loading?: boolean; // eslint-disable-line @typescript-eslint/no-unused-vars
}

export function ScoreGauge({ score, label, size = "md", className, loading }: ScoreGaugeProps) {
  const clamped = score === null || score === undefined ? 0 : Math.max(0, Math.min(100, score));
  
  return (
    <div 
      className={`rounded-control border border-brand-blue/15 bg-brand-surface p-2 shadow-sm dark:border-sky-300/20 ${className}`}
      style={{ width: size === "md" ? "100px" : "80px", height: size === "md" ? "60px" : "48px" }}
    >
      <svg 
        viewBox="0 0 200 120" 
        width={size === "md" ? 100 : 80} 
        height={size === "md" ? 60 : 48}
        preserveAspectRatio="xMidYMid meet"
        role="meter"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow={clamped}
        aria-label="Score"
      >
        <path 
          d="M 20 100 A 80 80 0 0 1 180 100" 
          fill="none" 
          stroke="var(--gauge-track)" 
          strokeWidth="16" 
          strokeLinecap="round"
          pathLength="100"
        />
        {clamped > 0 && (
          <path 
            d="M 20 100 A 80 80 0 0 1 180 100" 
            fill="none" 
            stroke="var(--gauge-fill)" 
            strokeWidth="16" 
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray={`${clamped} 100`}
          />
        )}
        <text 
          x={100} 
          y={88} 
          textAnchor="middle"
          className="fill-brand-ink text-[20px] font-black"
        >
          {clamped}
        </text>
        <text 
          x={100} 
          y={108} 
          textAnchor="middle"
          className="fill-slate-500 text-[10px] font-bold"
        >
          /100
        </text>
      </svg>
      {label && <p className="mt-1 text-[10px] font-medium text-slate-600 dark:text-slate-400 text-center">{label}</p>}
    </div>
  );
}