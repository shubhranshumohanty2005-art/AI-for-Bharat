"use client";

import React from "react";
import { RouteErrorFallback } from "@/components/common/RouteState";

export default function OfficerError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteErrorFallback
      heading="Unable to load Officer Portal"
      error={error}
      reset={reset}
      homeHref="/officer/dashboard"
    />
  );
}
