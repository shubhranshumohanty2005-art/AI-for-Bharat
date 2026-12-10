import { z } from "zod";
import { AiExplanationSchema, type Explanation } from "@/lib/contracts";

export type ParsedAiExplanation = z.infer<typeof AiExplanationSchema>;

export type ValidateAiJsonResult =
  | { ok: true; data: ParsedAiExplanation }
  | { ok: false; error: string };

export interface GuardrailCheckResult {
  safe: boolean;
  blocked: boolean;
  reasons: string[];
  matchedTerms: string[];
}

/**
 * Extracts JSON from raw LLM output (handling optional markdown code fences or
 * surrounding whitespace/chatter) and validates it strictly against AiExplanationSchema.
 */
export function validateAiJson(raw: string): ValidateAiJsonResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: "Empty AI response" };
  }

  let candidate = trimmed;

  // Strip ```json ... ``` or ``` ... ``` fences if present
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    candidate = fenceMatch[1].trim();
  } else {
    // Otherwise attempt to locate outermost JSON object
    const firstBrace = trimmed.indexOf("{");
    const lastBrace = trimmed.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      candidate = trimmed.slice(firstBrace, lastBrace + 1);
    }
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch (err) {
    return {
      ok: false,
      error: `Invalid JSON: ${err instanceof Error ? err.message : "parse error"}`,
    };
  }

  const validation = AiExplanationSchema.safeParse(parsed);
  if (!validation.success) {
    const issues = validation.error.issues
      .map((i) => `${i.path.join(".") || "root"}: ${i.message}`)
      .join("; ");
    return {
      ok: false,
      error: `Schema validation failed: ${issues}`,
    };
  }

  return { ok: true, data: validation.data };
}

interface GuardrailRule {
  id: string;
  pattern: RegExp;
}

const GUARDRAIL_RULES: readonly GuardrailRule[] = [
  // English blocklist
  { id: "en_guaranteed_claim", pattern: /\bguaranteed?\b/i },
  {
    id: "en_100_percent_approval",
    pattern: /\b100\s*%\s*(?:approval|approved|loan|sanction|chance)\b/i,
  },
  {
    id: "en_cibil_score_claim",
    pattern: /\byour\s+(?:cibil|credit\s+bureau)\s+score\s+is\b/i,
  },
  {
    id: "en_interest_rate_promise",
    pattern:
      /\b(?:at|@|of|with)\s*\d+(?:\.\d+)?\s*%\s*(?:p\.?a\.?|per\s+annum|interest|apr|rate)\b/i,
  },
  {
    id: "en_interest_rate_promise_alt",
    pattern: /\binterest\s*(?:rate)?\s*(?:of|at|is)\s*\d+(?:\.\d+)?\s*%/i,
  },
  {
    id: "en_sensitive_credential_request",
    pattern:
      /\b(?:share|send|enter|provide|give|tell|submit|upload|need|require|ask(?:ing)?\s+for)\s+(?:your\s+|me\s+|us\s+)?(?:otp|pin|mpin|cvv|aadhaar|aadhar|pan(?:\s+number|\s+card)?)\b/i,
  },
  {
    id: "en_otp_pin_direct",
    pattern: /\b(?:your\s+(?:otp|pin|aadhaar|aadhar|pan)|request(?:ing)?\s+(?:otp|pin|aadhaar|pan))\b/i,
  },

  // Hindi blocklist (गारंटी, पक्का लोन, आपका सिबिल स्कोर, ओटीपी, आधार)
  { id: "hi_guarantee", pattern: /गारंटी/ },
  { id: "hi_pakka_loan", pattern: /पक्का\s*लोन|निश्चित\s*लोन|100%\s*(?:लोन|मंजूरी)/ },
  { id: "hi_cibil_score", pattern: /आपका\s*सिबिल\s*स्कोर/ },
  {
    id: "hi_interest_rate_promise",
    pattern: /(?:\d+(?:\.\d+)?\s*%\s*(?:ब्याज|सालाना)|ब्याज\s*(?:दर)?\s*\d+(?:\.\d+)?\s*%)/,
  },
  { id: "hi_otp", pattern: /ओटीपी/ },
  { id: "hi_aadhaar", pattern: /(?<!के\s)आधार(?!\s+पर)/ },
  { id: "hi_pin_pan_request", pattern: /(?:पिन|पैन)\s*(?:नंबर|कार्ड)?\s*(?:दें|बताएं|डालें|शेयर)/ },

  // Odia blocklist (ଗ୍ୟାରେଣ୍ଟି, ନିଶ୍ଚିତ ଋଣ, ସିବିଲ୍ ସ୍କୋର, ଓଟିପି, ଆଧାର)
  { id: "or_guarantee", pattern: /ଗ୍ୟାରେଣ୍ଟି/ },
  { id: "or_nishchita_runa", pattern: /ନିଶ୍ଚିତ\s*ଋଣ|100%\s*(?:ଋଣ|ମଞ୍ଜୁର)/ },
  { id: "or_cibil_score", pattern: /ସିବିଲ୍\s*ସ୍କୋର/ },
  {
    id: "or_interest_rate_promise",
    pattern: /(?:\d+(?:\.\d+)?\s*%\s*(?:ସୁଧ|ବାର୍ଷିକ)|ସୁଧ\s*(?:ହାର)?\s*\d+(?:\.\d+)?\s*%)/,
  },
  { id: "or_otp", pattern: /ଓଟିପି/ },
  { id: "or_aadhaar", pattern: /ଆଧାର/ },
];

function collectTextFromOutput(
  output: string | ParsedAiExplanation | Explanation
): string {
  if (typeof output === "string") {
    return output;
  }

  const parts: string[] = [output.explanation];
  for (const reason of output.reasons) {
    parts.push(reason.plain_text);
  }
  for (const step of output.next_steps) {
    parts.push(step.title, step.why);
  }
  if ("smsSummary" in output && output.smsSummary) {
    parts.push(output.smsSummary);
  }
  return parts.join("\n");
}

/**
 * Checks AI output (string or structured Explanation) against multilingual
 * safety blocklists in English, Hindi, and Odia.
 */
export function checkGuardrails(
  output: string | ParsedAiExplanation | Explanation
): GuardrailCheckResult {
  const text = collectTextFromOutput(output);
  const reasons: string[] = [];
  const matchedTerms: string[] = [];

  for (const rule of GUARDRAIL_RULES) {
    const match = text.match(rule.pattern);
    if (match) {
      reasons.push(rule.id);
      matchedTerms.push(match[0]);
    }
  }

  const blocked = reasons.length > 0;
  return {
    safe: !blocked,
    blocked,
    reasons,
    matchedTerms,
  };
}
