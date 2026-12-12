import { NextResponse } from "next/server";
import { getPersonaByRef, PERSONAS } from "@/data/personas";
import { createRouteTimer, requireAuth } from "@/lib/auth/session";
import {
  PRIVATE_NO_STORE_HEADERS,
  enforceRateLimit,
  handleRouteError,
} from "@/lib/api/middleware";

export const runtime = "nodejs";
export const preferredRegion = "bom1";

export async function GET(req: Request) {
  const timer = createRouteTimer();
  try {
    const session = await timer.measure("auth", () =>
      requireAuth(req, ["user", "officer", "admin"])
    );
    await timer.measure("ratelimit", () =>
      enforceRateLimit(req, session, "GET:/api/persona-stats")
    );

    const url = new URL(req.url);
    const ref = url.searchParams.get("ref") ?? "gig-rider";
    const persona = getPersonaByRef(ref) ?? PERSONAS[0];
    if (!persona) {
      return timer.apply(
        NextResponse.json(
          { code: "NOT_FOUND", message_key: "errors.not_found" },
          { status: 404, headers: PRIVATE_NO_STORE_HEADERS }
        )
      );
    }

    const monthlySeries = persona.upiMonthly.map((m) => ({
      month: m.month,
      inflow: m.inflow,
      outflow: m.outflow,
      netSavings: m.inflow - m.outflow,
      counterpartyCount: m.counterparties.length,
    }));

    return timer.apply(
      NextResponse.json(
        {
          personaRef: persona.ref,
          occupation: persona.occupation,
          category: persona.category,
          monthsInActivity: persona.monthsInActivity,
          monthlySeries,
          billPayments: persona.billPayments,
          bureauScenario: persona.bureauScenario,
          synthetic: true,
        },
        { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
      )
    );
  } catch (err) {
    return timer.apply(handleRouteError(err));
  }
}
