"use client";

import React from "react";
import { RouteErrorFallback } from "@/components/common/RouteState";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteErrorFallback
      heading="Unable to load Borrower Dashboard"
      error={error}
      reset={reset}
      homeHref="/dashboard"
    />
  );
}
