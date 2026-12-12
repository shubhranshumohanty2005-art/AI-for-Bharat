import { z } from "zod";
import { sha256Hex, writeAuditEvent } from "@/lib/audit/logger";
import { AppError, assertCaseOwnership, createRouteTimer } from "@/lib/auth/session";
import { parseJsonBody, runProtectedMutation } from "@/lib/api/middleware";
import { createReferralAndUpdateCase, getCaseWithDetails } from "@/lib/db/store";

export const runtime = "nodejs";
export const preferredRegion = "bom1";

const ReferralSchema = z.object({
  caseId: z.string().uuid(),
  lenderRef: z.string().trim().min(2).max(80),
});

export async function POST(req: Request) {
  const timer = createRouteTimer();
  const res = await runProtectedMutation({
    req,
    route: "POST:/api/referrals",
    roles: ["user"],
    handler: async ({ session }) => {
      const body = await parseJsonBody(req, ReferralSchema);
      const caseDetails = await getCaseWithDetails(body.caseId);

      if (!caseDetails) {
        throw new AppError(404, "NOT_FOUND", "errors.case_not_found");
      }

      assertCaseOwnership(session, caseDetails.summary.userId);

      if (
        caseDetails.summary.status === "WITHDRAWN" ||
        caseDetails.consent?.status === "WITHDRAWN"
      ) {
        throw new AppError(403, "CONSENT_WITHDRAWN", "errors.consent_withdrawn");
      }

      if (!caseDetails.summary.profile) {
        throw new AppError(400, "PROFILE_REQUIRED", "errors.profile_required");
      }

      const created = await createReferralAndUpdateCase({
        caseId: body.caseId,
        lenderRef: body.lenderRef,
      });

      await writeAuditEvent({
        actorType: "user",
        actorRef: session.maskedRef,
        role: session.role,
        action: "REFERRAL_CREATED",
        caseId: body.caseId,
        modelTier: "none",
        inputHash: sha256Hex({ caseId: body.caseId, lenderRef: body.lenderRef }),
        outputSummary: `Referral created for lender ${body.lenderRef}`,
        metadata: {
          referralId: created.referral.id,
          lenderRef: body.lenderRef,
        },
      });

      return {
        status: 201,
        body: {
          referral: created.referral,
          caseStatus: created.caseStatus,
        },
      };
    },
  });
  return timer.apply(res);
}
