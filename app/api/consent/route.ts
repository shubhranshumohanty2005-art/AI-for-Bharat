import { z } from "zod";
import { CONSENT_SCOPES, LANGS } from "@/lib/contracts";
import { sha256Hex } from "@/lib/audit/logger";
import { createRouteTimer } from "@/lib/auth/session";
import { parseJsonBody, runProtectedMutation } from "@/lib/api/middleware";
import { createConsentAndCase } from "@/lib/db/store";

export const runtime = "nodejs";
export const preferredRegion = "bom1";

const ConsentRequestSchema = z.object({
  scopes: z.array(z.enum(CONSENT_SCOPES as [string, ...string[]])).min(1),
  purpose: z.string().trim().min(3).max(500),
  lang: z.enum(LANGS as [string, ...string[]]),
  validDays: z.number().int().min(1).max(365).default(90),
  helperId: z.string().trim().min(3).max(40).optional(),
  personaRef: z.string().trim().min(2).max(80).optional(),
  userQuery: z.string().trim().max(1000).optional(),
});

export async function POST(req: Request) {
  const timer = createRouteTimer();
  const res = await runProtectedMutation({
    req,
    route: "POST:/api/consent",
    roles: ["user"],
    handler: async ({ session }) => {
      const body = await parseJsonBody(req, ConsentRequestSchema);
      const result = await createConsentAndCase({
        userId: session.userId,
        maskedUserRef: session.maskedRef,
        scopes: body.scopes as ("upi_summary" | "ledger" | "bill_payments" | "assisted_help")[],
        purpose: body.purpose,
        lang: body.lang as "en" | "hi" | "or",
        validDays: body.validDays ?? 90,
        helperId: body.helperId ?? null,
        personaRef: body.personaRef,
        userQuery: body.userQuery ?? null,
        inputHash: sha256Hex({
          scopes: body.scopes,
          purpose: body.purpose,
          lang: body.lang,
          validDays: body.validDays,
        }),
      });

      return {
        status: 201,
        body: {
          consent: result.consent,
          caseId: result.caseId,
          synthetic: true as const,
        },
      };
    },
  });
  return timer.apply(res);
}
