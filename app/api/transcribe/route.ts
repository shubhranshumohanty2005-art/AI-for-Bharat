import { z } from "zod";
import { LANGS, type Lang } from "@/lib/contracts";
import { AppError, createRouteTimer } from "@/lib/auth/session";
import { runTranscribeEngine } from "@/lib/api/engines";
import { parseJsonBody, runProtectedMutation } from "@/lib/api/middleware";

export const runtime = "nodejs";
export const preferredRegion = "bom1";

const TranscribeJsonSchema = z.object({
  textFallback: z.string().trim().min(1).max(2000),
  lang: z.enum(LANGS as [string, ...string[]]),
});

const LangSchema = z.enum(LANGS as [string, ...string[]]);

export async function POST(req: Request) {
  const timer = createRouteTimer();
  const res = await runProtectedMutation({
    req,
    route: "POST:/api/transcribe",
    roles: ["user"],
    handler: async () => {
      const contentType = req.headers.get("content-type")?.toLowerCase() ?? "";

      if (contentType.includes("multipart/form-data")) {
        let form: FormData;
        try {
          form = await req.formData();
        } catch {
          throw new AppError(400, "VALIDATION_ERROR", "errors.invalid_form_data");
        }
        const rawLang = form.get("lang");
        const langParsed = LangSchema.safeParse(typeof rawLang === "string" ? rawLang : "");
        if (!langParsed.success) {
          throw langParsed.error;
        }
        const audio = form.get("audio");
        if (!(audio instanceof Blob)) {
          throw new AppError(400, "VALIDATION_ERROR", "errors.audio_required");
        }
        const audioBuffer = await audio.arrayBuffer();
        const fileName = "name" in audio && typeof audio.name === "string" ? audio.name : "audio.webm";
        const result = await runTranscribeEngine({
          lang: langParsed.data as Lang,
          audioBuffer,
          fileName,
          mimeType: audio.type || "audio/webm",
        });
        return {
          status: 200,
          body: {
            text: result.text,
            lang: result.lang,
            provider: result.provider,
            confidence: result.confidence,
          },
        };
      }

      const body = await parseJsonBody(req, TranscribeJsonSchema);
      const result = await runTranscribeEngine({
        lang: body.lang as Lang,
        textFallback: body.textFallback,
      });

      return {
        status: 200,
        body: {
          text: result.text,
          lang: result.lang,
          provider: result.provider,
          confidence: result.confidence,
        },
      };
    },
  });
  return timer.apply(res);
}
