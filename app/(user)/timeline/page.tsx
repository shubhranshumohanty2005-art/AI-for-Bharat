"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LegacyTimelineRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/dashboard/applications");
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-cream text-brand-blue">
      <p className="font-bold">Redirecting to My Applications &amp; Status Timeline...</p>
    </div>
  );
}
