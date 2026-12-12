import { NextResponse } from "next/server";
import { createRouteTimer, requireAuth } from "@/lib/auth/session";
import {
  PRIVATE_NO_STORE_HEADERS,
  enforceRateLimit,
  handleRouteError,
} from "@/lib/api/middleware";
import { listCasesForUser } from "@/lib/db/store";

export const runtime = "nodejs";
export const preferredRegion = "bom1";

export async function GET(req: Request) {
  const timer = createRouteTimer();
  try {
    const session = await timer.measure("auth", () => requireAuth(req, ["user"]));
    await timer.measure("ratelimit", () =>
      enforceRateLimit(req, session, "GET:/api/cases")
    );
    const cases = await timer.measure("db", () => listCasesForUser(session.userId));
    return timer.apply(
      NextResponse.json(
        { cases },
        { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
      )
    );
  } catch (err) {
    return timer.apply(handleRouteError(err));
  }
}
