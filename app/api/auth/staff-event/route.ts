import { NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditEvent } from "@/lib/audit/logger";
import { createRouteTimer, requireAuth } from "@/lib/auth/session";
import {
  PRIVATE_NO_STORE_HEADERS,
  enforceRateLimit,
  handleRouteError,
  parseJsonBody,
} from "@/lib/api/middleware";

export const runtime = "nodejs";
export const preferredRegion = "bom1";

const StaffEventSchema = z
  .object({
    event: z.enum(["login"]).default("login"),
  })
  .optional()
  .default({ event: "login" });

export async function POST(req: Request) {
  const timer = createRouteTimer();
  try {
    const session = await timer.measure("auth", () =>
      requireAuth(req, ["officer", "admin"])
    );
    await timer.measure("ratelimit", () =>
      enforceRateLimit(req, session, "POST:/api/auth/staff-event")
    );

    const body = await parseJsonBody(req, StaffEventSchema).catch(() => ({
      event: "login" as const,
    }));

    await timer.measure("db", () =>
      writeAuditEvent({
        actorType: session.role === "admin" ? "admin" : "officer",
        actorRef: session.maskedRef,
        role: session.role,
        action: "STAFF_LOGIN",
        modelTier: "none",
        outputSummary: "Staff portal login verified with role claim",
        metadata: {
          event: body?.event ?? "login",
          authProvider: session.authProvider ?? "password",
        },
      })
    );

    return timer.apply(
      NextResponse.json(
        { ok: true },
        { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
      )
    );
  } catch (err) {
    return timer.apply(handleRouteError(err));
  }
}
