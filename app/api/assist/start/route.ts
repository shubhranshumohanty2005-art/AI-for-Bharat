import { z } from "zod";
import { LANGS } from "@/lib/contracts";
import { sha256Hex, writeAuditEvent } from "@/lib/audit/logger";
import { createRouteTimer } from "@/lib/auth/session";
import { parseJsonBody, runProtectedMutation } from "@/lib/api/middleware";
import { getHelperById, upsertHelper } from "@/lib/db/store";

export const runtime = "nodejs";
export const preferredRegion = "bom1";

const AssistStartSchema = z.object({
  helperId: z.string().trim().min(3).max(40),
  centreCode: z.string().trim().min(2).max(40),
  userConsentConfirmed: z.literal(true),
  lang: z.enum(LANGS as [string, ...string[]]),
});

export async function POST(req: Request) {
  const timer = createRouteTimer();
  const res = await runProtectedMutation({
    req,
    route: "POST:/api/assist/start",
    roles: ["user"],
    handler: async ({ session }) => {
      const body = await parseJsonBody(req, AssistStartSchema);
      const startedAt = new Date().toISOString();

      let helper = await getHelperById(body.helperId);
      if (!helper) {
        helper = await upsertHelper({
          id: body.helperId,
          displayLabel: `CSC Helper ${body.helperId} (${body.centreCode})`,
          centreCode: body.centreCode,
          active: true,
        });
      }

      await writeAuditEvent({
        actorType: "helper",
        actorRef: body.helperId,
        role: session.role,
        action: "ASSIST_STARTED",
        modelTier: "none",
        inputHash: sha256Hex({
          helperId: body.helperId,
          centreCode: body.centreCode,
          userId: session.maskedRef,
        }),
        outputSummary: `Assisted mode started with ${helper.id}`,
        metadata: {
          centreCode: body.centreCode,
          lang: body.lang,
          assistedByUserRef: session.maskedRef,
        },
      });

      return {
        status: 200,
        body: {
          helperId: helper.id,
          displayLabel: helper.displayLabel,
          assistedMode: true as const,
          startedAt,
        },
      };
    },
  });
  return timer.apply(res);
}
