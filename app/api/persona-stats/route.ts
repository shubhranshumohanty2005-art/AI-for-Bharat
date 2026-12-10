import { NextResponse } from "next/server";
import { getPersonaByRef, PERSONAS } from "@/data/personas";
import { requireAuth } from "@/lib/auth/session";
import { enforceRateLimit, handleRouteError } from "@/lib/api/middleware";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const session = await requireAuth(req, ["user", "officer", "admin"]);
    await enforceRateLimit(req, session, "GET:/api/persona-stats");

    const url = new URL(req.url);
    const ref = url.searchParams.get("ref") ?? "gig-rider";
    const persona = getPersonaByRef(ref) ?? PERSONAS[0];
    if (!persona) {
      return NextResponse.json(
        { code: "NOT_FOUND", message_key: "errors.not_found" },
        { status: 404 }
      );
    }

    const monthlySeries = persona.upiMonthly.map((m) => ({
      month: m.month,
      inflow: m.inflow,
      outflow: m.outflow,
      netSavings: m.inflow - m.outflow,
      counterpartyCount: m.counterparties.length,
    }));

    return NextResponse.json({
      personaRef: persona.ref,
      occupation: persona.occupation,
      category: persona.category,
      monthsInActivity: persona.monthsInActivity,
      monthlySeries,
      billPayments: persona.billPayments,
      bureauScenario: persona.bureauScenario,
      synthetic: true,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
