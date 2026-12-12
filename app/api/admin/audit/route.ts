import { NextResponse } from "next/server";
import { z } from "zod";
import type { AuditAction } from "@/lib/contracts";
import { queryAuditEvents } from "@/lib/audit/logger";
import { createRouteTimer, requireAuth } from "@/lib/auth/session";
import {
  PRIVATE_NO_STORE_HEADERS,
  enforceRateLimit,
  handleRouteError,
} from "@/lib/api/middleware";

export const runtime = "nodejs";
export const preferredRegion = "bom1";

const AUDIT_ACTIONS = [
  "CONSENT_GIVEN",
  "CONSENT_WITHDRAWN",
  "CONNECTOR_CALL",
  "PROFILE_BUILT",
  "AI_EXPLANATION",
  "AI_NEXT_STEPS",
  "LOW_CONFIDENCE_ESCALATION",
  "REFERRAL_CREATED",
  "OFFICER_APPROVED",
  "OFFICER_REJECTED",
  "OFFICER_INFO_REQUESTED",
  "ASSIST_STARTED",
  "ASSIST_ENDED",
  "SLA_BREACH",
  "GUARDRAIL_BLOCK",
  "RATE_LIMITED",
  "DAILY_AI_CAP_REACHED",
  "STAFF_LOGIN",
  "STAFF_PROVISIONED",
  "STAFF_ROLE_UPDATED",
  "STAFF_PASSWORD_ROTATED",
] as const;

const AuditQuerySchema = z.object({
  actor: z.string().trim().max(80).optional(),
  action: z.enum(AUDIT_ACTIONS).optional(),
  caseId: z.string().uuid().optional(),
  from: z.string().trim().max(40).optional(),
  to: z.string().trim().max(40).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(25),
});

export async function GET(req: Request) {
  const timer = createRouteTimer();
  try {
    const session = await timer.measure("auth", () =>
      requireAuth(req, ["admin"])
    );
    await timer.measure("ratelimit", () =>
      enforceRateLimit(req, session, "GET:/api/admin/audit")
    );

    const url = new URL(req.url);
    const rawParams = {
      actor: url.searchParams.get("actor") || undefined,
      action: url.searchParams.get("action") || undefined,
      caseId: url.searchParams.get("caseId") || undefined,
      from: url.searchParams.get("from") || undefined,
      to: url.searchParams.get("to") || undefined,
      page: url.searchParams.get("page") || undefined,
      limit: url.searchParams.get("limit") || undefined,
    };

    const parsed = AuditQuerySchema.safeParse(rawParams);
    if (!parsed.success) {
      throw parsed.error;
    }

    const result = await timer.measure("db", () =>
      queryAuditEvents({
        actor: parsed.data.actor,
        action: parsed.data.action as AuditAction | undefined,
        caseId: parsed.data.caseId,
        from: parsed.data.from,
        to: parsed.data.to,
        page: parsed.data.page,
        limit: parsed.data.limit,
      })
    );

    return timer.apply(
      NextResponse.json(result, {
        status: 200,
        headers: PRIVATE_NO_STORE_HEADERS,
      })
    );
  } catch (err) {
    return timer.apply(handleRouteError(err));
  }
}
