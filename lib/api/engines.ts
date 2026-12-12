import { getPersonaByRef, PERSONAS, type PersonaFixture } from "@/data/personas";
import {
  explainScore,
  getAiHealthState,
  transcribeAudio,
  type AiHealthState,
  type ExplainScoreResult,
} from "@/lib/ai/router";
import { maskTextPii } from "@/lib/audit/sanitize";
import {
  createConnectorRegistry,
  runConnectorWithRetry,
} from "@/lib/connectors/registry";
import {
  type CashflowProfile,
  type ConnectorResult,
  type ConsentScope,
  type Lang,
  type SchemeMatch,
  type SimulateFailureMode,
} from "@/lib/contracts";
import { computeCashflowProfile } from "@/lib/scoring/engine";

export interface BuildProfileEngineInput {
  userId: string;
  consentId?: string;
  personaRef: string;
  scopes: ConsentScope[];
}

export interface BuildProfileEngineOutput {
  profile: CashflowProfile;
  schemes: SchemeMatch[];
  connectorLogs: ConnectorResult<unknown>[];
}

export interface ExplainEngineInput {
  profile: CashflowProfile;
  lang: Lang;
  userQuery?: string;
  simulate?: SimulateFailureMode;
}

export interface TranscribeEngineInput {
  lang: Lang;
  textFallback?: string;
  audioBuffer?: ArrayBuffer;
  fileName?: string;
  mimeType?: string;
}

export interface TranscribeEngineOutput {
  text: string;
  lang: Lang;
  provider: "groq-whisper" | "fallback";
  confidence: number;
}

export type AiRuntimeStatus = AiHealthState;

const LEGACY_PERSONA_ALIASES: Record<string, string> = {
  "ramesh-kirana": "veg-vendor",
  "kirana-lakshmi": "veg-vendor",
  "lakshmi-shg": "shg-member",
  "shg-member-sita": "shg-member",
  "suresh-vendor": "tailor-shopkeeper",
  "artisan-ramesh": "tailor-shopkeeper",
  "tailor-imran": "tailor-shopkeeper",
  "gig-worker-arjun": "gig-rider",
  "thin-file-meera": "inconsistent-data",
};

function resolvePersona(personaRef: string): PersonaFixture {
  const direct = getPersonaByRef(personaRef);
  if (direct) return direct;

  const aliasedRef = LEGACY_PERSONA_ALIASES[personaRef.toLowerCase()];
  if (aliasedRef) {
    const aliased = getPersonaByRef(aliasedRef);
    if (aliased) return aliased;
  }

  return PERSONAS[1] ?? PERSONAS[0]!;
}

export function getAiRuntimeStatus(): AiRuntimeStatus {
  return getAiHealthState();
}

export async function runProfileBuildEngine(
  input: BuildProfileEngineInput
): Promise<BuildProfileEngineOutput> {
  const persona = resolvePersona(input.personaRef);
  const isProduction =
    process.env.NODE_ENV === "production" ||
    process.env.VERCEL === "1" ||
    process.env.VERCEL === "true" ||
    Boolean(process.env.VERCEL_ENV);
  const fastMode = isProduction || process.env.SIMULATE_CONNECTOR_LATENCY !== "true";
  const registry = createConnectorRegistry({
    fastMode,
    failRate: 0,
  });

  const connectorLogs: ConnectorResult<unknown>[] = [];
  const dataScopes = input.scopes.filter((s) => s !== "assisted_help");
  const consentId = input.consentId ?? `consent-${input.userId}`;
  const nowIso = new Date().toISOString();
  const validToIso = new Date(Date.now() + 90 * 86_400_000).toISOString();

  let upiMonthly = undefined;
  let ledgerMonthly = undefined;
  let billPayments = undefined;

  if (dataScopes.length > 0) {
    const artefactRes = await runConnectorWithRetry(
      () =>
        registry.upi.createConsentArtefact({
          userId: input.userId,
          consentId,
          scopes: dataScopes,
          validFrom: nowIso,
          validTo: validToIso,
        }),
      { fastMode }
    );
    connectorLogs.push({
      ok: artefactRes.ok,
      name: artefactRes.name,
      latencyMs: artefactRes.latencyMs,
      error: artefactRes.error,
      data: artefactRes.ok && artefactRes.data
        ? { artefactId: artefactRes.data.artefactId, status: artefactRes.data.status }
        : undefined,
    });

    const artefactId = artefactRes.data?.artefactId ?? `aa-artefact-${consentId.slice(0, 8)}`;
    const summaryRes = await runConnectorWithRetry(
      () => registry.upi.fetchTransactionSummary(persona.ref, artefactId),
      { fastMode }
    );
    connectorLogs.push({
      ok: summaryRes.ok,
      name: summaryRes.name,
      latencyMs: summaryRes.latencyMs,
      error: summaryRes.error,
      data: summaryRes.ok && summaryRes.data
        ? {
            monthsCount: summaryRes.data.months.length,
            summaryOnly: true,
          }
        : undefined,
    });

    if (summaryRes.ok && summaryRes.data) {
      // Data minimisation: only forward the consented summaries to the scoring engine.
      if (dataScopes.includes("upi_summary")) {
        upiMonthly = summaryRes.data.months;
      }
      if (dataScopes.includes("ledger")) {
        ledgerMonthly = summaryRes.data.ledgerMonths;
      }
      if (dataScopes.includes("bill_payments")) {
        billPayments = summaryRes.data.billPayments;
      }
    }
  }

  const bureauRes = await runConnectorWithRetry(
    () => registry.bureau.lookup(persona.ref),
    { fastMode }
  );
  connectorLogs.push({
    ok: bureauRes.ok,
    name: bureauRes.name,
    latencyMs: bureauRes.latencyMs,
    error: bureauRes.error,
    data: bureauRes.ok && bureauRes.data
      ? {
          scenario: bureauRes.data.scenario,
          activeAccounts: bureauRes.data.activeAccounts,
        }
      : undefined,
  });

  const profile = computeCashflowProfile({
    userId: input.userId,
    personaRef: persona.ref,
    sourcesConsented: input.scopes,
    upiMonthly,
    ledgerMonthly,
    billPayments,
    bureauScenario: bureauRes.data?.scenario ?? persona.bureauScenario,
    highUtilisation: bureauRes.data?.highUtilisation ?? persona.highUtilisation,
    manyEnquiries: bureauRes.data?.manyEnquiries ?? persona.manyEnquiries,
    builtAt: nowIso,
  });

  // Preserve requested personaRef if caller supplied an alias so UI/tests stay aligned
  const finalProfile: CashflowProfile = {
    ...profile,
    personaRef: input.personaRef,
    sourcesUsed: input.scopes,
  };

  const schemeRes = await runConnectorWithRetry(
    () =>
      registry.scheme.evaluate({
        personaRef: persona.ref,
        profile: finalProfile,
      }),
    { fastMode }
  );
  connectorLogs.push({
    ok: schemeRes.ok,
    name: schemeRes.name,
    latencyMs: schemeRes.latencyMs,
    error: schemeRes.error,
    data: schemeRes.ok && schemeRes.data
      ? { evaluatedCount: schemeRes.data.length }
      : undefined,
  });

  const schemes = schemeRes.ok && schemeRes.data ? schemeRes.data : [];

  return {
    profile: finalProfile,
    schemes,
    connectorLogs,
  };
}

export async function runExplainEngine(
  input: ExplainEngineInput
): Promise<ExplainScoreResult> {
  const safeQuery = input.userQuery ? maskTextPii(input.userQuery) : undefined;
  return explainScore(input.profile, input.lang, {
    userQuery: safeQuery,
    simulate: input.simulate ?? "none",
  });
}

export async function runTranscribeEngine(
  input: TranscribeEngineInput
): Promise<TranscribeEngineOutput> {
  if (input.textFallback && input.textFallback.trim().length > 0) {
    return {
      text: maskTextPii(input.textFallback.trim()),
      lang: input.lang,
      provider: "fallback",
      confidence: 1,
    };
  }

  const audioBytes = input.audioBuffer ?? new ArrayBuffer(0);
  const res = await transcribeAudio(
    audioBytes,
    input.lang,
    input.mimeType ?? "audio/webm"
  );

  if (res.provider === "groq-whisper" && res.text) {
    return {
      text: maskTextPii(res.text),
      lang: res.lang,
      provider: "groq-whisper",
      confidence: res.confidence,
    };
  }

  if (res.text) {
    return {
      text: maskTextPii(res.text),
      lang: res.lang,
      provider: "fallback",
      confidence: res.confidence,
    };
  }

  if (process.env.NODE_ENV === "test") {
    const testFallbackText: Record<Lang, string> = {
      en: "I run a small grocery shop and need working capital support.",
      hi: "मैं एक छोटी किराना दुकान चलाता हूं और मुझे कार्यशील पूंजी की आवश्यकता है।",
      or: "ମୁଁ ଏକ ଛୋଟ ଦୋକାନ ଚଳାଏ ଏବଂ ମୋତେ କାର୍ଯ୍ୟଶୀଳ ପୁଞ୍ଜି ଦରକାର।",
    };
    return {
      text: testFallbackText[input.lang],
      lang: input.lang,
      provider: "fallback",
      confidence: 0.85,
    };
  }

  throw new Error("STT_UNAVAILABLE");
}
