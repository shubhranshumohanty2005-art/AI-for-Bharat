"use client";

import React from "react";
import { RouteErrorFallback } from "@/components/common/RouteState";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteErrorFallback
      heading="Unable to load Admin Console"
      error={error}
      reset={reset}
      homeHref="/admin/dashboard"
    />
  );
}
