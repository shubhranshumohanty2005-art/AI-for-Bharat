import { z } from "zod";
import { sha256Hex, writeAuditEventsBatch } from "@/lib/audit/logger";
import { AppError, assertCaseOwnership, createRouteTimer } from "@/lib/auth/session";
import { runProfileBuildEngine } from "@/lib/api/engines";
import { parseJsonBody, runProtectedMutation } from "@/lib/api/middleware";
import {
  getCaseWithDetails,
  getConsentById,
  saveProfileAndUpdateCase,
} from "@/lib/db/store";

export const runtime = "nodejs";
export const preferredRegion = "bom1";

const BuildProfileSchema = z.object({
  caseId: z.string().uuid(),
  consentId: z.string().uuid(),
  personaRef: z.string().trim().min(2).max(80),
});

export async function POST(req: Request) {
  const timer = createRouteTimer();
  const res = await runProtectedMutation({
    req,
    route: "POST:/api/profile/build",
    roles: ["user"],
    handler: async ({ session }) => {
      const body = await parseJsonBody(req, BuildProfileSchema);
      const caseDetails = await getCaseWithDetails(body.caseId);

      if (!caseDetails) {
        throw new AppError(404, "NOT_FOUND", "errors.case_or_consent_not_found");
      }

      const consent =
        caseDetails.consent && caseDetails.consent.id === body.consentId
          ? caseDetails.consent
          : await getConsentById(body.consentId);

      if (!consent) {
        throw new AppError(404, "NOT_FOUND", "errors.case_or_consent_not_found");
      }

      assertCaseOwnership(session, caseDetails.summary.userId);
      if (consent.userId !== session.userId) {
        throw new AppError(403, "FORBIDDEN", "errors.forbidden");
      }

      if (
        consent.status === "WITHDRAWN" ||
        caseDetails.summary.status === "WITHDRAWN"
      ) {
        throw new AppError(403, "CONSENT_WITHDRAWN", "errors.consent_withdrawn");
      }

      if (
        consent.status === "EXPIRED" ||
        new Date(consent.validTo).getTime() <= Date.now()
      ) {
        throw new AppError(403, "CONSENT_REQUIRED", "errors.consent_expired");
      }

      if (
        caseDetails.summary.consentId &&
        caseDetails.summary.consentId !== consent.id
      ) {
        throw new AppError(403, "CONSENT_REQUIRED", "errors.consent_mismatch");
      }

      const engineOut = await runProfileBuildEngine({
        userId: session.userId,
        consentId: consent.id,
        personaRef: body.personaRef,
        scopes: consent.scopes,
      });

      const saved = await saveProfileAndUpdateCase({
        caseId: body.caseId,
        consentId: consent.id,
        userId: session.userId,
        profile: {
          personaRef: engineOut.profile.personaRef,
          score: engineOut.profile.score,
          band: engineOut.profile.band,
          reasons: engineOut.profile.reasons,
          subScores: engineOut.profile.subScores ?? [],
          dataSufficient: engineOut.profile.dataSufficient,
          sourcesUsed: engineOut.profile.sourcesUsed,
          degraded: Boolean(engineOut.profile.degraded),
          builtAt: engineOut.profile.builtAt,
        },
      });

      await writeAuditEventsBatch([
        {
          actorType: "system",
          actorRef: session.maskedRef,
          role: session.role,
          action: "CONNECTOR_CALL",
          caseId: body.caseId,
          modelTier: "none",
          inputHash: sha256Hex({ personaRef: body.personaRef, scopes: consent.scopes }),
          outputSummary: `Executed ${engineOut.connectorLogs.length} connector(s)`,
          metadata: {
            connectors: engineOut.connectorLogs.map((l) => ({
              name: l.name,
              ok: l.ok,
              latencyMs: l.latencyMs,
            })),
          },
        },
        {
          actorType: "user",
          actorRef: session.maskedRef,
          role: session.role,
          action: "PROFILE_BUILT",
          caseId: body.caseId,
          modelTier: "none",
          inputHash: sha256Hex({ caseId: body.caseId, consentId: body.consentId }),
          outputSummary: `Built profile score=${engineOut.profile.score ?? "null"} band=${engineOut.profile.band ?? "null"}`,
          metadata: {
            profileId: saved.profileId,
            dataSufficient: engineOut.profile.dataSufficient,
            sourcesUsed: engineOut.profile.sourcesUsed,
          },
        },
      ]);

      return {
        status: 200,
        body: {
          profile: {
            ...engineOut.profile,
            id: saved.profileId,
          },
          schemes: engineOut.schemes,
          connectorLogs: engineOut.connectorLogs,
          caseStatus: saved.caseStatus,
        },
      };
    },
  });
  return timer.apply(res);
}
