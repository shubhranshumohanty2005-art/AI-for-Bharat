import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AppError,
  assertCaseOwnership,
  createRouteTimer,
  requireAuth,
} from "@/lib/auth/session";
import {
  PRIVATE_NO_STORE_HEADERS,
  enforceRateLimit,
  handleRouteError,
} from "@/lib/api/middleware";
import { getCaseWithDetails } from "@/lib/db/store";

export const runtime = "nodejs";
export const preferredRegion = "bom1";

const UuidSchema = z.string().uuid();

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const timer = createRouteTimer();
  try {
    const session = await timer.measure("auth", () =>
      requireAuth(req, ["user", "officer"])
    );
    await timer.measure("ratelimit", () =>
      enforceRateLimit(req, session, "GET:/api/cases/[id]")
    );

    const { id } = await context.params;
    const idParsed = UuidSchema.safeParse(id);
    if (!idParsed.success) {
      throw idParsed.error;
    }

    const details = await timer.measure("db", () =>
      getCaseWithDetails(idParsed.data)
    );
    if (!details) {
      throw new AppError(404, "NOT_FOUND", "errors.case_not_found");
    }

    assertCaseOwnership(session, details.summary.userId);

    return timer.apply(
      NextResponse.json(
        {
          case: details.summary,
          consent: details.consent,
        },
        { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
      )
    );
  } catch (err) {
    return timer.apply(handleRouteError(err));
  }
}
