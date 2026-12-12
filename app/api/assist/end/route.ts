import { z } from "zod";
import { sha256Hex, writeAuditEvent } from "@/lib/audit/logger";
import { AppError, createRouteTimer } from "@/lib/auth/session";
import { parseJsonBody, runProtectedMutation } from "@/lib/api/middleware";
import { setCaseAssistedMode } from "@/lib/db/store";

export const runtime = "nodejs";
export const preferredRegion = "bom1";

const AssistEndSchema = z.object({
  helperId: z.string().trim().min(3).max(40),
  caseId: z.string().uuid().optional(),
});

export async function POST(req: Request) {
  const timer = createRouteTimer();
  const res = await runProtectedMutation({
    req,
    route: "POST:/api/assist/end",
    roles: ["user"],
    handler: async ({ session }) => {
      const body = await parseJsonBody(req, AssistEndSchema);
      const endedAt = new Date().toISOString();

      if (body.caseId) {
        const res = await setCaseAssistedMode({
          caseId: body.caseId,
          userId: session.userId,
          helperId: body.helperId,
          assistedMode: false,
        });
        if (res === "NOT_FOUND") {
          throw new AppError(404, "NOT_FOUND", "errors.case_not_found");
        }
        if (res === "FORBIDDEN") {
          throw new AppError(403, "FORBIDDEN", "errors.forbidden");
        }
      }

      await writeAuditEvent({
        actorType: "helper",
        actorRef: body.helperId,
        role: session.role,
        action: "ASSIST_ENDED",
        caseId: body.caseId ?? null,
        modelTier: "none",
        inputHash: sha256Hex({ helperId: body.helperId, caseId: body.caseId }),
        outputSummary: `Assisted mode ended for ${body.helperId}`,
        metadata: {
          endedByUserRef: session.maskedRef,
        },
      });

      return {
        status: 200,
        body: {
          assistedMode: false as const,
          endedAt,
        },
      };
    },
  });
  return timer.apply(res);
}
