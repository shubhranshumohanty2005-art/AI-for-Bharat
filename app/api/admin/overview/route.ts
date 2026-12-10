import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { enforceRateLimit, handleRouteError } from "@/lib/api/middleware";
import { DEMO_USERS_BY_ID } from "@/lib/db/seed-data";
import { listOfficerQueue } from "@/lib/db/store";
import { getAiHealthState } from "@/lib/ai/router";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const session = await requireAuth(req, ["admin"]);
    await enforceRateLimit(req, session, "GET:/api/admin/overview");

    const queue = await listOfficerQueue({ filter: "all", sort: "priority" });
    const usersList = Object.values(DEMO_USERS_BY_ID);
    const regularUsers = usersList.filter((u) => u.role === "user");
    const officers = usersList.filter((u) => u.role === "officer");

    const officerStats = officers.map((o) => ({
      id: o.id,
      maskedRef: o.maskedRef,
      preferredLang: o.preferredLang,
      assignedOrDecided: queue.cases.filter(
        (c) => c.referral?.officerId === o.id
      ).length,
      pendingQueueCount: queue.counts.pending ?? 0,
      slaBreachedCount: queue.counts.sla_overdue ?? 0,
    }));

    const ai = getAiHealthState();

    return NextResponse.json({
      metrics: {
        totalRegisteredUsers: regularUsers.length,
        totalOfficers: officers.length,
        totalReferrals: queue.cases.filter((c) => Boolean(c.referral)).length,
        pendingCases: queue.counts.pending ?? 0,
        completedAssessments: queue.cases.filter((c) => Boolean(c.profile)).length,
        aiRequests: ai.dailyCallsUsed,
        systemErrors: 0,
      },
      users: regularUsers.map((u) => ({
        id: u.id,
        maskedRef: u.maskedRef,
        preferredLang: u.preferredLang,
        personaRef: u.personaRef,
        status: "ACTIVE",
      })),
      officers: officerStats,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
