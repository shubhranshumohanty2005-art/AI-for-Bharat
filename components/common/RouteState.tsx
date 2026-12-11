"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";

export function RouteSkeleton({
  title,
  cards = 4,
}: {
  title: string;
  cards?: number;
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={title}
      className="mx-auto max-w-6xl space-y-6 p-6"
    >
      <span className="sr-only">{title}</span>
      <div className="h-16 animate-pulse rounded-card border border-brand-blue/10 bg-brand-surface" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: cards }).map((_, idx) => (
          <div
            key={idx}
            className="h-28 animate-pulse rounded-card border border-brand-blue/10 bg-brand-surface"
          />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-card border border-brand-blue/10 bg-brand-surface" />
    </div>
  );
}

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
          <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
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
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try Again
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
