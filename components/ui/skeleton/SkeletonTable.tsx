"use client";

import React from "react";
import { Skeleton } from "./Skeleton";

/**
 * Table placeholder: header row + a fixed number of body rows.
 * Reserves exact width per column so the real table doesn't shift (CLS < 0.05).
 */
interface SkeletonTableProps {
  rows?: number;
  cols?: number;
  className?: string;
}

const COL_WIDTHS = [0.18, 0.22, 0.14, 0.16, 0.12, 0.1, 0.08];

export function SkeletonTable({ rows = 4, cols = 6, className = "" }: SkeletonTableProps) {
  const visibleCols = Math.min(cols, COL_WIDTHS.length);
  return (
    <div
      aria-hidden="true"
      className={`overflow-x-auto rounded-control border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 ${className}`}
    >
      <table className="w-full border-collapse text-left text-sm">
        <thead className="border-b border-slate-200 bg-brand-cream text-xs font-bold uppercase tracking-wider text-brand-blue dark:border-slate-800 dark:bg-slate-800 dark:text-sky-200">
          <tr>
            {Array.from({ length: visibleCols }).map((_, i) => (
              <th key={i} className="px-4 py-3">
                <Skeleton width={COL_WIDTHS[i]!} height={12} radius="none" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
          {Array.from({ length: rows }).map((_, r) => (
            <tr key={r} className="align-middle">
              {Array.from({ length: visibleCols }).map((_, c) => (
                <td key={c} className="px-4 py-3">
                  <Skeleton
                    width={[0.95, 0.7, 0.5, 0.85, 0.4, 0.6, 0.35][c % 7]!}
                    height={14}
                    radius="sm"
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
