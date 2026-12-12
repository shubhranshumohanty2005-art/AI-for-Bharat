"use client";

import React from "react";
import { Skeleton } from "./Skeleton";

/**
 * Circular skeleton placeholder.
 * Used for score rings, avatars, and small round chips.
 */
interface SkeletonCircleProps {
  size?: number | string;
  className?: string;
}

export function SkeletonCircle({ size = 48, className = "" }: SkeletonCircleProps) {
  return (
    <Skeleton
      width={size}
      height={size}
      radius="full"
      className={`skeleton-circle ${className}`}
      testId="skeleton-circle"
    />
  );
}
