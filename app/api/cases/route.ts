import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { enforceRateLimit, handleRouteError } from "@/lib/api/middleware";
import { listCasesForUser } from "@/lib/db/store";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const session = await requireAuth(req, ["user"]);
    await enforceRateLimit(req, session, "GET:/api/cases");
    const cases = await listCasesForUser(session.userId);
    return NextResponse.json({ cases }, { status: 200 });
  } catch (err) {
    return handleRouteError(err);
  }
}
