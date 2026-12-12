import { z } from "zod";
import { LANGS, type CaseStatus, type Lang, type SimulateFailureMode } from "@/lib/contracts";
import {
  sha256Hex,
  writeAuditEventsBatch,
  type WriteAuditEventInput,
} from "@/lib/audit/logger";
import { AppError, assertCaseOwnership, createRouteTimer } from "@/lib/auth/session";
import { runExplainEngine } from "@/lib/api/engines";
import { parseJsonBody, runProtectedMutation } from "@/lib/api/middleware";
import { getCaseWithDetails, saveExplanationAndUpdateCase } from "@/lib/db/store";

export const runtime = "nodejs";
export const preferredRegion = "bom1";

const SimulateModeSchema = z.enum(["none", "groq_fail", "nvidia_fail", "both_fail"]);

const ExplainSchema = z.object({
  caseId: z.string().uuid(),
  lang: z.enum(LANGS as [string, ...string[]]),
  userQuery: z.string().trim().max(1000).optional(),
  simulate: SimulateModeSchema.optional(),
});

export async function POST(req: Request) {
  const timer = createRouteTimer();
  const res = await runProtectedMutation({
    req,
    route: "POST:/api/explain",
    roles: ["user"],
    handler: async ({ session }) => {
      const body = await parseJsonBody(req, ExplainSchema);
      const url = new URL(req.url);
      const querySimulateRaw = url.searchParams.get("simulate");
      const querySimulate = querySimulateRaw
        ? SimulateModeSchema.parse(querySimulateRaw)
        : undefined;
      const simulate: SimulateFailureMode = querySimulate ?? body.simulate ?? "none";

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

      const profile = caseDetails.summary.profile;
      if (!profile) {
        throw new AppError(400, "PROFILE_REQUIRED", "errors.profile_required");
      }

      const explanation = await runExplainEngine({
        profile,
        lang: body.lang as Lang,
        userQuery: body.userQuery ?? caseDetails.summary.userQuery ?? undefined,
        simulate,
      });

      const thresholdRaw = Number(process.env.AI_CONFIDENCE_THRESHOLD ?? "0.70");
      const threshold = Number.isFinite(thresholdRaw) ? thresholdRaw : 0.7;

      const escalated =
        explanation.confidence < threshold ||
        explanation.needs_human === true ||
        !profile.dataSufficient;

      const caseStatus: CaseStatus = escalated ? "NEEDS_OFFICER" : "EXPLAINED";

      const reasons: string[] = [];
      if (explanation.confidence < threshold) {
        reasons.push(`confidence ${explanation.confidence.toFixed(2)} < ${threshold.toFixed(2)}`);
      }
      if (explanation.needs_human) {
        reasons.push("needs_human=true");
      }
      if (!profile.dataSufficient) {
        reasons.push("insufficient_data");
      }
      const escalationReason = escalated ? `Auto-escalated: ${reasons.join("; ")}` : null;

      await saveExplanationAndUpdateCase({
        caseId: body.caseId,
        explanation,
        caseStatus,
        escalated,
        escalationReason,
      });

      const modelTier = explanation.tier ?? "template";
      const auditEvents: WriteAuditEventInput[] = [];

      if (explanation.dailyCapReached) {
        auditEvents.push({
          actorType: "system",
          actorRef: "sys_***00",
          role: session.role,
          action: "DAILY_AI_CAP_REACHED",
          caseId: body.caseId,
          modelTier,
          confidence: explanation.confidence,
          inputHash: sha256Hex({ caseId: body.caseId }),
          outputSummary: "Daily AI call cap reached; fell back to deterministic template",
          metadata: { lang: body.lang },
        });
      }

      if (explanation.guardrailBlocked) {
        auditEvents.push({
          actorType: "system",
          actorRef: "sys_***00",
          role: session.role,
          action: "GUARDRAIL_BLOCK",
          caseId: body.caseId,
          modelTier,
          confidence: explanation.confidence,
          inputHash: sha256Hex({ caseId: body.caseId }),
          outputSummary: "Unsafe LLM phrasing blocked by safety guardrails",
          metadata: { lang: body.lang, attemptedTiers: explanation.attemptedTiers },
        });
      }

      auditEvents.push({
        actorType: "user",
        actorRef: session.maskedRef,
        role: session.role,
        action: "AI_EXPLANATION",
        caseId: body.caseId,
        modelTier,
        confidence: explanation.confidence,
        inputHash: sha256Hex({ caseId: body.caseId, lang: body.lang, score: profile.score }),
        outputSummary: `Explanation generated via ${modelTier} (confidence=${explanation.confidence})`,
        metadata: {
          lang: body.lang,
          escalated,
          simulate,
        },
      });

      if (escalated) {
        auditEvents.push({
          actorType: "system",
          actorRef: "sys_***00",
          role: session.role,
          action: "LOW_CONFIDENCE_ESCALATION",
          caseId: body.caseId,
          modelTier,
          confidence: explanation.confidence,
          inputHash: sha256Hex({ confidence: explanation.confidence, threshold }),
          outputSummary: escalationReason ?? "Case escalated to officer",
          metadata: {
            threshold,
            needsHuman: explanation.needs_human,
            dataSufficient: profile.dataSufficient,
          },
        });
      }

      await writeAuditEventsBatch(auditEvents);

      return {
        status: 200,
        body: {
          explanation,
          caseStatus,
          escalated,
        },
      };
    },
  });
  return timer.apply(res);
}
