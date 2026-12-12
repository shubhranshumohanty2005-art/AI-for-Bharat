import { z } from "zod";
import { AppError, createRouteTimer } from "@/lib/auth/session";
import { parseJsonBody, runProtectedMutation } from "@/lib/api/middleware";
import { recordOfficerDecision } from "@/lib/db/store";

export const runtime = "nodejs";
export const preferredRegion = "bom1";

const OfficerDecisionSchema = z.object({
  caseId: z.string().uuid(),
  decision: z.enum(["APPROVED", "REJECTED", "INFO_REQUESTED"]),
  reason: z.string().trim().min(15).max(1000),
});

export async function POST(req: Request) {
  const timer = createRouteTimer();
  const res = await runProtectedMutation({
    req,
    route: "POST:/api/officer/decision",
    roles: ["officer"],
    handler: async ({ session }) => {
      const body = await parseJsonBody(req, OfficerDecisionSchema);
      const outcome = await recordOfficerDecision({
        caseId: body.caseId,
        officerId: session.userId,
        maskedOfficerRef: session.maskedRef,
        decision: body.decision,
        reason: body.reason,
      });

      if (!outcome.ok) {
        if (outcome.code === "NOT_FOUND") {
          throw new AppError(404, "NOT_FOUND", "errors.case_not_found");
        }
        throw new AppError(409, "CONSENT_WITHDRAWN", "errors.consent_withdrawn");
      }

      return {
        status: 200,
        body: {
          caseId: outcome.caseId,
          status: outcome.status,
          referral: outcome.referral,
          decidedAt: outcome.decidedAt,
        },
      };
    },
  });
  return timer.apply(res);
}
