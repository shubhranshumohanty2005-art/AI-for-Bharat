"use client";

import React from "react";
import { Skeleton } from "./Skeleton";
import { SkeletonCircle } from "./SkeletonCircle";

/**
 * List placeholder: fixed number of rows, each with a title line + detail line.
 * Reserves exact height so the real list doesn't cause CLS.
 */
interface SkeletonListProps {
  rows?: number;
  className?: string;
}

export function SkeletonList({ rows = 4, className = "" }: SkeletonListProps) {
  return (
    <div
      aria-hidden="true"
      className={`space-y-3 ${className}`}
      style={{ height: `${rows * 72}px` }}
    >
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="flex items-start gap-3 rounded-card border border-brand-blue/10 bg-brand-surface p-3 dark:border-sky-300/20"
        >
          <SkeletonCircle size={36} />
          <div className="flex flex-col gap-1.5">
            <Skeleton width="55%" height={16} radius="control" />
            <Skeleton width="35%" height={14} radius="sm" />
          </div>
        </div>
      ))}
    </div>
  );
}
