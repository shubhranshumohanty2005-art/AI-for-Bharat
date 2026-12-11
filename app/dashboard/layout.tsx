"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { AUTH_SESSION_HINT_KEY, useAuth } from "@/components/auth/AuthProvider";
import { BorrowerProvider } from "@/components/dashboard/BorrowerContext";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

function DashboardAuthGuard({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const hasSessionHint =
      typeof window !== "undefined" &&
      window.localStorage.getItem(AUTH_SESSION_HINT_KEY) === "1";

    if ((!auth.loading && !auth.user) || (auth.loading && !auth.user && !hasSessionHint)) {
      const target =
        pathname && pathname.startsWith("/") ? pathname : "/dashboard";
      router.replace(`/login?next=${encodeURIComponent(target)}`);
    }
  }, [auth.loading, auth.user, pathname, router]);

  if (auth.loading || !auth.user) {
    return (
      <div
        aria-busy="true"
        className="min-h-screen bg-brand-cream p-6 text-brand-ink"
      >
        <div className="mx-auto max-w-6xl space-y-6">
          <div className="flex items-center justify-between rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm">
            <div className="space-y-2">
              <p className="text-lg font-extrabold text-brand-heading">
                {auth.loading ? "Loading CreditSetu Dashboard..." : "Redirecting to Borrower Sign In..."}
              </p>
              <div className="h-3 w-48 animate-pulse rounded bg-brand-muted" />
            </div>
            <Loader2
              className="h-5 w-5 animate-spin text-brand-heading"
              aria-hidden="true"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-28 animate-pulse rounded-card border border-brand-blue/10 bg-brand-surface p-5"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardAuthGuard>
      <BorrowerProvider>
        <DashboardShell>{children}</DashboardShell>
      </BorrowerProvider>
    </DashboardAuthGuard>
  );
}
