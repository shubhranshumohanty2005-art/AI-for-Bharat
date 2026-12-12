import { z } from "zod";
import { AppError, createRouteTimer } from "@/lib/auth/session";
import { parseJsonBody, runProtectedMutation } from "@/lib/api/middleware";
import { withdrawConsentTransaction } from "@/lib/db/store";

export const runtime = "nodejs";
export const preferredRegion = "bom1";

const WithdrawSchema = z.object({
  consentId: z.string().uuid(),
  caseId: z.string().uuid().optional(),
  reason: z.string().trim().max(500).optional(),
});

export async function POST(req: Request) {
  const timer = createRouteTimer();
  const res = await runProtectedMutation({
    req,
    route: "POST:/api/consent/withdraw",
    roles: ["user"],
    handler: async ({ session }) => {
      const body = await parseJsonBody(req, WithdrawSchema);
      const outcome = await withdrawConsentTransaction({
        consentId: body.consentId,
        userId: session.userId,
        maskedUserRef: session.maskedRef,
        caseId: body.caseId,
        reason: body.reason,
      });

      if (!outcome.ok) {
        if (outcome.code === "NOT_FOUND") {
          throw new AppError(404, "NOT_FOUND", "errors.consent_not_found");
        }
        if (outcome.code === "FORBIDDEN") {
          throw new AppError(403, "FORBIDDEN", "errors.forbidden");
        }
        throw new AppError(
          409,
          "CONSENT_ALREADY_WITHDRAWN",
          "errors.consent_already_withdrawn"
        );
      }

      return {
        status: 200,
        body: {
          withdrawn: outcome.withdrawn,
          consentId: outcome.consentId,
          closedCaseIds: outcome.closedCaseIds,
          deletedProfilesCount: outcome.deletedProfilesCount,
        },
      };
    },
  });
  return timer.apply(res);
}
