import { NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditEvent } from "@/lib/audit/logger";
import { requireAuth } from "@/lib/auth/session";
import {
  PRIVATE_NO_STORE_HEADERS,
  enforceRateLimit,
  handleRouteError,
  parseJsonBody,
} from "@/lib/api/middleware";

export const runtime = "nodejs";

const StaffEventSchema = z
  .object({
    event: z.enum(["login"]).default("login"),
  })
  .optional()
  .default({ event: "login" });

export async function POST(req: Request) {
  try {
    // Rate-limit per IP prior to/alongside token check to throttle brute-force staff probes
    await enforceRateLimit(req, undefined, "POST:/api/auth/staff-event");

    const session = await requireAuth(req, ["officer", "admin"]);
    await enforceRateLimit(req, session, "POST:/api/auth/staff-event");

    const body = await parseJsonBody(req, StaffEventSchema).catch(() => ({
      event: "login" as const,
    }));

    await writeAuditEvent({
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
    });

    return NextResponse.json(
      { ok: true },
      { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
