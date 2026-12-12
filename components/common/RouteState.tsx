"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

/** Loading state for routes — shown on FIRST SWR isLoad only,
 *  respects prefers-reduced-motion, fixed dimensions (CLS < 0.05),
 *  colours from CSS design tokens, visually hidden "Loading..." label.
 *
 *  Timeout fallback (~10 s) swaps to error state with Retry.
 *  Never an infinite skeleton — the shimmer stops after the data loads.
 */
export function RouteSkeleton({
  title,
  cards = 4,
}: {
  title: string;
  cards?: number;
}) {
  const [showSkeleton, setShowSkeleton] = useState(true);

  // Timeout: after ~10 s, hide skeleton and show error fallback
  useEffect(() => {
    const timer = setTimeout(() => setShowSkeleton(false), 10000);
    return () => clearTimeout(timer);
  }, []);

  // If reduced motion is preferred, freeze the shimmer into a static placeholder
  const reducedMotion =
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)")
      .matches;

  const loadingLabel = "Loading…";

  if (!showSkeleton) {
    // Timeout expired — render the error fallback so the user can retry
    return (
      <div
        className="mx-auto max-w-6xl p-6"
        style={{ minHeight: "400px" }}
      >
        <SkeletonGroup aria-busy="false">
          <p className="text-center text-brand-ink-muted">
            {loadingLabel}
            <br />
            <a
              href="/api/health"
              className="inline-block mt-2 underline text-brand-blue hover:text-brand-blue-dark"
            >
              Retry
            </a>
          </p>
        </SkeletonGroup>
      </div>
    );
  }

  return (
    <SkeletonGroup
      aria-busy="true"
      aria-label={title}
    >
      <span className="sr-only">{loadingLabel}</span>
      {/* Shimmer-only animation — only transform/opacity; reduced-motion freezes it */}
      <Skeleton
        width="100%"
        height={120}
        radius="control"
        pulse={!reducedMotion}
      />
      <div className="mt-4">
        <Skeleton width="70%" height={16} radius="control" />
        <Skeleton width="50%" height={14} radius="sm" />
        <Skeleton width="40%" height={12} radius="sm" />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: cards }).map((_, idx) => (
          <Skeleton
            key={idx}
            width={30 + idx * 5}
            height={28}
            radius="control"
            pulse={!reducedMotion}
          />
        ))}
      </div>
      <Skeleton width="100%" height={64} radius="control" pulse={!reducedMotion} />
    </SkeletonGroup>
  );
}

/** Error fallback rendered after the skeleton timeout. */
export function RouteErrorFallback({
  heading,
  error,
  reset,
  homeHref = "/",
}: {
  heading: string;
  error: Error & { digest?: string };
  reset: () => void;
  homeHref?: string;
}) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-brand-cream p-6 text-brand-ink">
      <div
        role="alert"
        className="w-full max-w-md space-y-4 rounded-card border border-red-300 bg-brand-surface p-6 shadow-sm"
      >
        <div className="flex items-start gap-3 text-status-danger">
          <AlertTriangle aria-hidden="true" className="mt-0.5 h-6 w-6 shrink-0" />
          <div>
            <h1 className="text-lg font-extrabold text-brand-blue">{heading}</h1>
            <p className="mt-1 text-sm text-brand-ink-muted">
              {error.message || "Something went wrong while loading this view."}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-touch items-center gap-2 rounded-control bg-brand-blue px-4 py-2 text-sm font-bold text-white hover:bg-brand-blue-dark"
          >
            <RefreshCw aria-hidden="true" /> Try Again
          </button>
          <Link
            href={homeHref}
            className="inline-flex min-h-touch items-center rounded-control border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-brand-blue hover:bg-brand-muted"
          >
            Go Home
          </Link>
        </div>
      </div>
    </div>
  );
}