import { NextResponse } from "next/server";
import { z } from "zod";
import { AppError, requireAuth } from "@/lib/auth/session";
import {
  enforceRateLimit,
  handleRouteError,
  parseJsonBody,
} from "@/lib/api/middleware";
import {
  getUserById,
  listAllUsers,
  listOfficerQueue,
  updateUserProfile,
} from "@/lib/db/store";
import { getAiHealthState } from "@/lib/ai/router";

export const runtime = "nodejs";

const UserStatusPatchSchema = z.object({
  userId: z.string().min(1).max(128),
  status: z.enum(["ACTIVE", "SUSPENDED"]),
});

export async function GET(req: Request) {
  try {
    const session = await requireAuth(req, ["admin"]);
    await enforceRateLimit(req, session, "GET:/api/admin/overview");

    const [queue, usersList] = await Promise.all([
      listOfficerQueue({ filter: "all", sort: "priority" }),
      listAllUsers(),
    ]);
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
        status: u.status ?? "ACTIVE",
        authProvider:
          u.authProvider ??
          (Array.isArray(u.providers) &&
          u.providers.some((providerId) => providerId === "google.com")
            ? "google"
            : "password"),
        providers: u.providers ?? [],
      })),
      officers: officerStats,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

const ADMIN_REAUTH_MAX_AGE_SECONDS = 12 * 3600;

export async function PATCH(req: Request) {
  try {
    const session = await requireAuth(req, ["admin"], {
      maxAuthAgeSeconds: ADMIN_REAUTH_MAX_AGE_SECONDS,
    });
    await enforceRateLimit(req, session, "PATCH:/api/admin/overview");

    const parsed = await parseJsonBody(req, UserStatusPatchSchema);
    const existing = await getUserById(parsed.userId);
    if (!existing) {
      throw new AppError(404, "NOT_FOUND", "errors.not_found");
    }

    const updated = await updateUserProfile(parsed.userId, {
      status: parsed.status,
    });

    return NextResponse.json({
      user: {
        id: updated.id,
        maskedRef: updated.maskedRef,
        preferredLang: updated.preferredLang,
        personaRef: updated.personaRef,
        status: updated.status ?? "ACTIVE",
        authProvider:
          updated.authProvider ??
          (Array.isArray(updated.providers) &&
          updated.providers.some((providerId) => providerId === "google.com")
            ? "google"
            : "password"),
        providers: updated.providers ?? [],
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
