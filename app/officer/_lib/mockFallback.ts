import {
  ReasonCode,
  type AuditEvent,
  type CaseStatus,
  type CaseSummary,
  type ConnectorResult,
  type Consent,
  type Referral,
} from "@/lib/contracts";
import {
  computeQueueCounts,
  filterAndSortQueue,
  type QueueFilter,
  type QueueSort,
} from "./utils";

const HOUR_MS = 3_600_000;

function isoOffset(offsetHours: number): string {
  return new Date(Date.now() + offsetHours * HOUR_MS).toISOString();
}

function createInitialConsents(): Record<string, Consent> {
  return {
    "cns-101": {
      id: "cns-101",
      userId: "user-syn-9012",
      scopes: ["upi_summary", "ledger", "bill_payments", "assisted_help"],
      purpose: "Cash-flow readiness assessment & micro-enterprise loan referral",
      dataTypes: ["UPI_INFLOWS", "MERCHANT_LEDGER", "UTILITY_BILLS"],
      fiTypes: ["DEPOSIT", "UPI"],
      validFrom: isoOffset(-72),
      validTo: isoOffset(24 * 87),
      status: "ACTIVE",
      lang: "hi",
      helperId: "HLP-4021",
      createdAt: isoOffset(-72),
    },
    "cns-102": {
      id: "cns-102",
      userId: "user-syn-3104",
      scopes: ["upi_summary", "bill_payments"],
      purpose: "Cash-flow readiness explanation & SHG scheme eligibility check",
      dataTypes: ["UPI_INFLOWS", "UTILITY_BILLS"],
      fiTypes: ["DEPOSIT"],
      validFrom: isoOffset(-18),
      validTo: isoOffset(24 * 89),
      status: "ACTIVE",
      lang: "or",
      helperId: null,
      createdAt: isoOffset(-18),
    },
    "cns-103": {
      id: "cns-103",
      userId: "user-syn-5541",
      scopes: ["upi_summary", "ledger", "bill_payments"],
      purpose: "Working capital credit readiness check",
      dataTypes: ["UPI_INFLOWS", "MERCHANT_LEDGER", "UTILITY_BILLS"],
      fiTypes: ["DEPOSIT", "UPI"],
      validFrom: isoOffset(-20),
      validTo: isoOffset(24 * 89),
      status: "ACTIVE",
      lang: "en",
      helperId: null,
      createdAt: isoOffset(-20),
    },
    "cns-104": {
      id: "cns-104",
      userId: "user-syn-7782",
      scopes: ["upi_summary", "ledger", "bill_payments", "assisted_help"],
      purpose: "Dairy cooperative expansion cash-flow referral",
      dataTypes: ["UPI_INFLOWS", "MERCHANT_LEDGER", "UTILITY_BILLS"],
      fiTypes: ["DEPOSIT", "UPI"],
      validFrom: isoOffset(-96),
      validTo: isoOffset(24 * 86),
      status: "ACTIVE",
      lang: "hi",
      helperId: "HLP-2190",
      createdAt: isoOffset(-96),
    },
    "cns-105": {
      id: "cns-105",
      userId: "user-syn-1189",
      scopes: ["upi_summary"],
      purpose: "First-time borrower readiness assessment",
      dataTypes: ["UPI_INFLOWS"],
      fiTypes: ["UPI"],
      validFrom: isoOffset(-120),
      validTo: isoOffset(24 * 85),
      status: "ACTIVE",
      lang: "en",
      helperId: null,
      createdAt: isoOffset(-120),
    },
    "cns-106": {
      id: "cns-106",
      userId: "user-syn-6640",
      scopes: ["upi_summary", "bill_payments"],
      purpose: "Tailoring workshop credit readiness assessment",
      dataTypes: ["UPI_INFLOWS", "UTILITY_BILLS"],
      fiTypes: ["DEPOSIT"],
      validFrom: isoOffset(-48),
      validTo: isoOffset(24 * 88),
      status: "WITHDRAWN",
      lang: "or",
      helperId: "HLP-4021",
      createdAt: isoOffset(-48),
      withdrawnAt: isoOffset(-2),
    },
  };
}

function createInitialCases(): CaseSummary[] {
  return [
    {
      id: "case-101-overdue",
      userId: "user-syn-9012",
      maskedUserRef: "USR-9012",
      consentId: "cns-101",
      personaRef: "kirana-seasonal-hi",
      lang: "hi",
      status: "NEEDS_OFFICER",
      userQuery:
        "मेरी किराना दुकान की बिक्री त्योहारों में ज़्यादा होती है, क्या मुझे 50,000 रुपये का ऋण मिल सकता है?",
      helperId: "HLP-4021",
      assistedMode: true,
      profile: {
        id: "prof-101",
        userId: "user-syn-9012",
        personaRef: "kirana-seasonal-hi",
        score: 54,
        band: "BUILDING",
        reasons: [
          {
            code: ReasonCode.HIGH_OUTFLOW_RATIO,
            weight: 0.3,
            direction: "negative",
          },
          {
            code: ReasonCode.IRREGULAR_SAVINGS,
            weight: 0.25,
            direction: "negative",
          },
          {
            code: ReasonCode.THIN_FILE,
            weight: 0.2,
            direction: "neutral",
          },
        ],
        subScores: [
          {
            factor: "income_stability",
            rawScore: 58,
            weight: 0.25,
            weightedScore: 14.5,
          },
          {
            factor: "inflow_outflow_ratio",
            rawScore: 44,
            weight: 0.25,
            weightedScore: 11.0,
          },
          {
            factor: "savings_regularity",
            rawScore: 41,
            weight: 0.2,
            weightedScore: 8.2,
          },
          {
            factor: "bill_consistency",
            rawScore: 76,
            weight: 0.15,
            weightedScore: 11.4,
          },
          {
            factor: "txn_diversity",
            rawScore: 59,
            weight: 0.15,
            weightedScore: 8.85,
          },
        ],
        dataSufficient: true,
        sourcesUsed: ["upi_summary", "ledger", "bill_payments"],
        degraded: false,
        monthsAnalyzed: 6,
        bureauScenario: "THIN_FILE",
        builtAt: isoOffset(-30),
        synthetic: true,
      },
      explanation: {
        explanation:
          "आपकी किराना दुकान में नियमित UPI आय है और बिजली बिल समय पर भरे गए हैं। हालांकि, स्टॉक खरीद के कारण मासिक निकासी अधिक है और बचत में उतार-चढ़ाव होने से केस मानव समीक्षा के लिए भेजा गया है।",
        reasons: [
          {
            code: ReasonCode.HIGH_OUTFLOW_RATIO,
            plain_text: "Monthly wholesale stock outflows exceed 78% of inflows.",
          },
          {
            code: ReasonCode.IRREGULAR_SAVINGS,
            plain_text: "Month-end surplus buffer varied significantly over 6 months.",
          },
        ],
        next_steps: [
          {
            id: "ns-1",
            title: "Separate personal & shop UPI outflows",
            why: "Improves net cash-flow ratio clarity for micro-lenders.",
            effort: "low",
          },
          {
            id: "ns-2",
            title: "Keep ₹2,000 minimum month-end balance for 2 cycles",
            why: "Demonstrates steady savings regularity.",
            effort: "medium",
          },
        ],
        confidence: 0.58,
        needs_human: true,
        language: "hi",
        tier: "nvidia",
        synthetic: true,
      },
      referral: null,
      timeline: [
        { status: "SUBMITTED", at: isoOffset(-31), note: "Assisted intake via CSC centre" },
        { status: "CONSENT_RECORDED", at: isoOffset(-30.5), note: "Consent cns-101 recorded" },
        { status: "PROFILE_BUILT", at: isoOffset(-30), note: "Score 54 (BUILDING)" },
        {
          status: "NEEDS_OFFICER",
          at: isoOffset(-29.5),
          note: "Escalated: confidence 0.58 below 0.70 threshold",
        },
      ],
      aiTier: "nvidia",
      confidence: 0.58,
      needsHuman: true,
      escalationReason:
        "AI confidence 0.58 is below 0.70 threshold; seasonal inventory spikes require human officer check.",
      slaDueAt: isoOffset(-5.5),
      slaBreached: true,
      createdAt: isoOffset(-31),
      updatedAt: isoOffset(-29.5),
    },
    {
      id: "case-102-insufficient",
      userId: "user-syn-3104",
      maskedUserRef: "USR-3104",
      consentId: "cns-102",
      personaRef: "weaver-thin-or",
      lang: "or",
      status: "NEEDS_OFFICER",
      userQuery: "ମୋର କେବଳ 2 ମାସର UPI ତଥ୍ୟ ଅଛି, ପରବର୍ତ୍ତୀ ପଦକ୍ଷେପ କଣ?",
      helperId: null,
      assistedMode: false,
      profile: {
        id: "prof-102",
        userId: "user-syn-3104",
        personaRef: "weaver-thin-or",
        score: null,
        band: null,
        reasons: [
          {
            code: ReasonCode.INSUFFICIENT_DATA,
            weight: 0.6,
            direction: "neutral",
          },
          {
            code: ReasonCode.NO_CREDIT_HISTORY,
            weight: 0.4,
            direction: "neutral",
          },
        ],
        subScores: [
          {
            factor: "income_stability",
            rawScore: 32,
            weight: 0.25,
            weightedScore: 8.0,
          },
          {
            factor: "inflow_outflow_ratio",
            rawScore: 48,
            weight: 0.25,
            weightedScore: 12.0,
          },
          {
            factor: "savings_regularity",
            rawScore: 28,
            weight: 0.2,
            weightedScore: 5.6,
          },
          {
            factor: "bill_consistency",
            rawScore: 60,
            weight: 0.15,
            weightedScore: 9.0,
          },
          {
            factor: "txn_diversity",
            rawScore: 25,
            weight: 0.15,
            weightedScore: 3.75,
          },
        ],
        dataSufficient: false,
        sourcesUsed: ["upi_summary", "bill_payments"],
        degraded: true,
        monthsAnalyzed: 2,
        bureauScenario: "NO_RECORD",
        builtAt: isoOffset(-6),
        synthetic: true,
      },
      explanation: {
        explanation:
          "Insufficient digital cash-flow history (2 months observed; minimum 3 months needed for reliable scoring). Deterministic template guidance provided and escalated for officer review.",
        reasons: [
          {
            code: ReasonCode.INSUFFICIENT_DATA,
            plain_text: "Only 2 months of digital UPI transactions available.",
          },
          {
            code: ReasonCode.NO_CREDIT_HISTORY,
            plain_text: "No prior formal credit bureau tradeline detected.",
          },
        ],
        next_steps: [
          {
            id: "ns-102-1",
            title: "Route weekly loom sales via UPI for 60 days",
            why: "Builds the 3-month minimum cash-flow trail.",
            effort: "low",
          },
        ],
        confidence: 0.42,
        needs_human: true,
        language: "or",
        tier: "template",
        synthetic: true,
      },
      referral: null,
      timeline: [
        { status: "SUBMITTED", at: isoOffset(-6.5) },
        { status: "CONSENT_RECORDED", at: isoOffset(-6.3) },
        {
          status: "PROFILE_BUILT",
          at: isoOffset(-6.1),
          note: "Insufficient data (< 3 months); score omitted",
        },
        {
          status: "NEEDS_OFFICER",
          at: isoOffset(-6),
          note: "Data sufficiency guard + template fallback",
        },
      ],
      aiTier: "template",
      confidence: 0.42,
      needsHuman: true,
      escalationReason:
        "Insufficient data (< 3 months of UPI records) and deterministic template fallback triggered.",
      slaDueAt: isoOffset(18.35),
      slaBreached: false,
      createdAt: isoOffset(-6.5),
      updatedAt: isoOffset(-6),
    },
    {
      id: "case-103-inforeq",
      userId: "user-syn-5541",
      maskedUserRef: "USR-5541",
      consentId: "cns-103",
      personaRef: "auto-driver-en",
      lang: "en",
      status: "INFO_REQUESTED",
      userQuery: "Can I qualify for EV three-wheeler battery working capital?",
      helperId: null,
      assistedMode: false,
      profile: {
        id: "prof-103",
        userId: "user-syn-5541",
        personaRef: "auto-driver-en",
        score: 61,
        band: "BUILDING",
        reasons: [
          {
            code: ReasonCode.LOW_TXN_DIVERSITY,
            weight: 0.25,
            direction: "negative",
          },
          {
            code: ReasonCode.THIN_FILE,
            weight: 0.2,
            direction: "neutral",
          },
        ],
        subScores: [
          {
            factor: "income_stability",
            rawScore: 68,
            weight: 0.25,
            weightedScore: 17.0,
          },
          {
            factor: "inflow_outflow_ratio",
            rawScore: 63,
            weight: 0.25,
            weightedScore: 15.75,
          },
          {
            factor: "savings_regularity",
            rawScore: 55,
            weight: 0.2,
            weightedScore: 11.0,
          },
          {
            factor: "bill_consistency",
            rawScore: 72,
            weight: 0.15,
            weightedScore: 10.8,
          },
          {
            factor: "txn_diversity",
            rawScore: 43,
            weight: 0.15,
            weightedScore: 6.45,
          },
        ],
        dataSufficient: true,
        sourcesUsed: ["upi_summary", "ledger", "bill_payments"],
        degraded: false,
        monthsAnalyzed: 5,
        bureauScenario: "THIN_FILE",
        builtAt: isoOffset(-19),
        synthetic: true,
      },
      explanation: {
        explanation:
          "Your daily ride inflows are steady across 5 months, putting you in the BUILDING band (61/100). Adding utility bill receipts or fleet permit documents will help complete officer verification.",
        reasons: [
          {
            code: ReasonCode.LOW_TXN_DIVERSITY,
            plain_text: "Most inflows arrive from a single aggregator settlement account.",
          },
        ],
        next_steps: [
          {
            id: "ns-103-1",
            title: "Share permit & charging station receipts",
            why: "Confirms active commercial operations for NBFC partner.",
            effort: "low",
          },
        ],
        confidence: 0.79,
        needs_human: false,
        language: "en",
        tier: "groq",
        synthetic: true,
      },
      referral: {
        id: "ref-103",
        caseId: "case-103-inforeq",
        lenderRef: "LND-MICRO-EV",
        status: "INFO_REQUESTED",
        officerId: "OFF-1042",
        reason: "Requested 2 months of EV charging receipts to verify daily net margin.",
        decidedAt: isoOffset(-10),
        createdAt: isoOffset(-18),
      },
      timeline: [
        { status: "SUBMITTED", at: isoOffset(-20) },
        { status: "CONSENT_RECORDED", at: isoOffset(-19.8) },
        { status: "PROFILE_BUILT", at: isoOffset(-19) },
        { status: "EXPLAINED", at: isoOffset(-18.5) },
        {
          status: "INFO_REQUESTED",
          at: isoOffset(-10),
          note: "Officer OFF-1042 requested charging receipts",
        },
      ],
      aiTier: "groq",
      confidence: 0.79,
      needsHuman: true,
      escalationReason: "Follow-up document check requested by officer.",
      slaDueAt: isoOffset(3.2),
      slaBreached: false,
      createdAt: isoOffset(-20),
      updatedAt: isoOffset(-10),
    },
    {
      id: "case-104-approved",
      userId: "user-syn-7782",
      maskedUserRef: "USR-7782",
      consentId: "cns-104",
      personaRef: "dairy-coop-hi",
      lang: "hi",
      status: "APPROVED",
      userQuery: "क्या मेरी डेयरी की नियमित आय लोन के लिए तैयार है?",
      helperId: "HLP-2190",
      assistedMode: true,
      profile: {
        id: "prof-104",
        userId: "user-syn-7782",
        personaRef: "dairy-coop-hi",
        score: 78,
        band: "READY",
        reasons: [
          {
            code: ReasonCode.THIN_FILE,
            weight: 0.15,
            direction: "neutral",
          },
        ],
        subScores: [
          {
            factor: "income_stability",
            rawScore: 86,
            weight: 0.25,
            weightedScore: 21.5,
          },
          {
            factor: "inflow_outflow_ratio",
            rawScore: 79,
            weight: 0.25,
            weightedScore: 19.75,
          },
          {
            factor: "savings_regularity",
            rawScore: 74,
            weight: 0.2,
            weightedScore: 14.8,
          },
          {
            factor: "bill_consistency",
            rawScore: 82,
            weight: 0.15,
            weightedScore: 12.3,
          },
          {
            factor: "txn_diversity",
            rawScore: 64,
            weight: 0.15,
            weightedScore: 9.6,
          },
        ],
        dataSufficient: true,
        sourcesUsed: ["upi_summary", "ledger", "bill_payments"],
        degraded: false,
        monthsAnalyzed: 6,
        bureauScenario: "FAIR_FILE",
        builtAt: isoOffset(-94),
        synthetic: true,
      },
      explanation: {
        explanation:
          "आपकी डेयरी सहकारी समिति से आने वाली आय और बिल भुगतान बहुत नियमित हैं। आपका स्कोर 78 (READY) है।",
        reasons: [
          {
            code: ReasonCode.THIN_FILE,
            plain_text: "Limited bureau history, offset by strong 6-month cash inflows.",
          },
        ],
        next_steps: [
          {
            id: "ns-104-1",
            title: "Proceed with Mudra Shishu / Dairy Partner referral",
            why: "Cash-flow readiness meets partner lender threshold.",
            effort: "low",
          },
        ],
        confidence: 0.88,
        needs_human: false,
        language: "hi",
        tier: "groq",
        synthetic: true,
      },
      referral: {
        id: "ref-104",
        caseId: "case-104-approved",
        lenderRef: "LND-MUDRA-COOP",
        externalRef: "EXT-SYN-88412",
        status: "APPROVED",
        officerId: "OFF-1042",
        reason: "Verified 6-month dairy cooperative settlements and consistent utility payments.",
        decidedAt: isoOffset(-70),
        createdAt: isoOffset(-90),
      },
      timeline: [
        { status: "SUBMITTED", at: isoOffset(-96) },
        { status: "CONSENT_RECORDED", at: isoOffset(-95.5) },
        { status: "PROFILE_BUILT", at: isoOffset(-94) },
        { status: "EXPLAINED", at: isoOffset(-93) },
        {
          status: "APPROVED",
          at: isoOffset(-70),
          note: "Approved by OFF-1042 for cooperative dairy referral",
        },
      ],
      aiTier: "groq",
      confidence: 0.88,
      needsHuman: false,
      escalationReason: null,
      slaDueAt: isoOffset(-72),
      slaBreached: false,
      createdAt: isoOffset(-96),
      updatedAt: isoOffset(-70),
    },
    {
      id: "case-105-rejected",
      userId: "user-syn-1189",
      maskedUserRef: "USR-1189",
      consentId: "cns-105",
      personaRef: "street-vendor-en",
      lang: "en",
      status: "REJECTED",
      userQuery: "Why is my score in the Early band?",
      helperId: null,
      assistedMode: false,
      profile: {
        id: "prof-105",
        userId: "user-syn-1189",
        personaRef: "street-vendor-en",
        score: 34,
        band: "EARLY",
        reasons: [
          {
            code: ReasonCode.MISSED_BILL_PAYMENTS,
            weight: 0.35,
            direction: "negative",
          },
          {
            code: ReasonCode.LOW_INCOME_STABILITY,
            weight: 0.35,
            direction: "negative",
          },
          {
            code: ReasonCode.HIGH_UTILISATION,
            weight: 0.3,
            direction: "negative",
          },
        ],
        subScores: [
          {
            factor: "income_stability",
            rawScore: 29,
            weight: 0.25,
            weightedScore: 7.25,
          },
          {
            factor: "inflow_outflow_ratio",
            rawScore: 36,
            weight: 0.25,
            weightedScore: 9.0,
          },
          {
            factor: "savings_regularity",
            rawScore: 25,
            weight: 0.2,
            weightedScore: 5.0,
          },
          {
            factor: "bill_consistency",
            rawScore: 30,
            weight: 0.15,
            weightedScore: 4.5,
          },
          {
            factor: "txn_diversity",
            rawScore: 55,
            weight: 0.15,
            weightedScore: 8.25,
          },
        ],
        dataSufficient: true,
        sourcesUsed: ["upi_summary"],
        degraded: false,
        monthsAnalyzed: 4,
        bureauScenario: "LOW_SCORE",
        builtAt: isoOffset(-118),
        synthetic: true,
      },
      explanation: {
        explanation:
          "Your current cash-flow score is 34 (EARLY) due to missed utility cycles and irregular weekly inflows. Follow the 60-day stabilization steps before re-applying.",
        reasons: [
          {
            code: ReasonCode.MISSED_BILL_PAYMENTS,
            plain_text: "2 missed utility payments in the last 4 billing cycles.",
          },
          {
            code: ReasonCode.LOW_INCOME_STABILITY,
            plain_text: "Weekly inflows fluctuated by over 55%.",
          },
        ],
        next_steps: [
          {
            id: "ns-105-1",
            title: "Enable auto-pay reminders for mobile & electricity bills",
            why: "Bill consistency is a fast-improving readiness signal.",
            effort: "low",
          },
        ],
        confidence: 0.65,
        needs_human: false,
        language: "en",
        tier: "template",
        synthetic: true,
      },
      referral: {
        id: "ref-105",
        caseId: "case-105-rejected",
        lenderRef: "LND-SVANIDHI",
        status: "REJECTED",
        officerId: "OFF-1042",
        reason: "Not ready for referral yet; advised 60-day bill consistency coaching.",
        decidedAt: isoOffset(-98),
        createdAt: isoOffset(-115),
      },
      timeline: [
        { status: "SUBMITTED", at: isoOffset(-120) },
        { status: "CONSENT_RECORDED", at: isoOffset(-119) },
        { status: "PROFILE_BUILT", at: isoOffset(-118) },
        { status: "EXPLAINED", at: isoOffset(-117) },
        {
          status: "REJECTED",
          at: isoOffset(-98),
          note: "Rejected by OFF-1042 with coaching plan",
        },
      ],
      aiTier: "template",
      confidence: 0.65,
      needsHuman: false,
      escalationReason: null,
      slaDueAt: isoOffset(-96),
      slaBreached: false,
      createdAt: isoOffset(-120),
      updatedAt: isoOffset(-98),
    },
    {
      id: "case-106-withdrawn",
      userId: "user-syn-6640",
      maskedUserRef: "USR-6640",
      consentId: "cns-106",
      personaRef: "tailor-withdrawn-or",
      lang: "or",
      status: "WITHDRAWN",
      userQuery: "ସିଲେଇ ମେସିନ୍ ଋଣ ପାଇଁ ମୋର ଡାଟା ଯାଞ୍ଚ କରନ୍ତୁ |",
      helperId: "HLP-4021",
      assistedMode: true,
      profile: null,
      explanation: null,
      referral: null,
      timeline: [
        { status: "SUBMITTED", at: isoOffset(-48), note: "Assisted session HLP-4021" },
        { status: "CONSENT_RECORDED", at: isoOffset(-47.5) },
        { status: "NEEDS_OFFICER", at: isoOffset(-12), note: "Queued for review" },
        {
          status: "WITHDRAWN",
          at: isoOffset(-2),
          note: "User withdrew consent cns-106; derived profile deleted",
        },
      ],
      aiTier: "none",
      confidence: null,
      needsHuman: false,
      escalationReason: "Consent was withdrawn by the borrower.",
      slaDueAt: isoOffset(12),
      slaBreached: false,
      createdAt: isoOffset(-48),
      updatedAt: isoOffset(-2),
    },
  ];
}

function createInitialConnectorLogs(): Record<string, ConnectorResult<unknown>[]> {
  return {
    "case-101-overdue": [
      { ok: true, name: "upi_summary", latencyMs: 142 },
      { ok: true, name: "ledger", latencyMs: 198 },
      { ok: true, name: "bill_payments", latencyMs: 115 },
    ],
    "case-102-insufficient": [
      { ok: true, name: "upi_summary", latencyMs: 121 },
      { ok: true, name: "bill_payments", latencyMs: 109 },
      {
        ok: false,
        name: "ledger",
        latencyMs: 410,
        error: "Scope not consented by user",
      },
    ],
    "case-103-inforeq": [
      { ok: true, name: "upi_summary", latencyMs: 95 },
      { ok: true, name: "ledger", latencyMs: 134 },
      { ok: true, name: "bill_payments", latencyMs: 88 },
    ],
    "case-104-approved": [
      { ok: true, name: "upi_summary", latencyMs: 112 },
      { ok: true, name: "ledger", latencyMs: 140 },
      { ok: true, name: "bill_payments", latencyMs: 99 },
    ],
    "case-105-rejected": [
      { ok: true, name: "upi_summary", latencyMs: 104 },
    ],
    "case-106-withdrawn": [
      {
        ok: false,
        name: "upi_summary",
        latencyMs: 12,
        error: "Blocked: Consent WITHDRAWN",
      },
    ],
  };
}

function createInitialAuditEvents(): AuditEvent[] {
  const baseEvents: AuditEvent[] = [
    {
      id: "aud-001",
      ts: isoOffset(-31),
      actorType: "helper",
      actorRef: "HLP-4021",
      role: "user",
      action: "ASSIST_STARTED",
      caseId: "case-101-overdue",
      modelTier: "none",
      confidence: null,
      outputSummary: "Assisted mode started at CSC centre ODISHA-04",
      metadata: { centreCode: "CSC-OD-04", lang: "hi" },
    },
    {
      id: "aud-002",
      ts: isoOffset(-30.5),
      actorType: "user",
      actorRef: "USR-9012",
      role: "user",
      action: "CONSENT_GIVEN",
      caseId: "case-101-overdue",
      modelTier: "none",
      confidence: null,
      outputSummary: "Granted scopes upi_summary, ledger, bill_payments, assisted_help",
      metadata: { consentId: "cns-101", validDays: 90 },
    },
    {
      id: "aud-003",
      ts: isoOffset(-30.2),
      actorType: "system",
      actorRef: "SYS-CORE",
      role: "user",
      action: "CONNECTOR_CALL",
      caseId: "case-101-overdue",
      modelTier: "none",
      confidence: null,
      outputSummary: "Fetched 3 synthetic connectors in 455ms",
      metadata: { connectors: ["upi_summary", "ledger", "bill_payments"] },
    },
    {
      id: "aud-004",
      ts: isoOffset(-30),
      actorType: "system",
      actorRef: "SYS-SCORE",
      role: "user",
      action: "PROFILE_BUILT",
      caseId: "case-101-overdue",
      modelTier: "none",
      confidence: null,
      outputSummary: "Deterministic score=54 band=BUILDING",
      metadata: { dataSufficient: true, monthsAnalyzed: 6 },
    },
    {
      id: "aud-005",
      ts: isoOffset(-29.7),
      actorType: "system",
      actorRef: "SYS-AI",
      role: "user",
      action: "AI_EXPLANATION",
      caseId: "case-101-overdue",
      modelTier: "nvidia",
      confidence: 0.58,
      outputSummary: "Generated HI explanation via NVIDIA NIM fallback",
      metadata: { piiMasked: true, groqFallback: true },
    },
    {
      id: "aud-006",
      ts: isoOffset(-29.5),
      actorType: "system",
      actorRef: "SYS-GUARD",
      role: "user",
      action: "LOW_CONFIDENCE_ESCALATION",
      caseId: "case-101-overdue",
      modelTier: "nvidia",
      confidence: 0.58,
      outputSummary: "Escalated to officer queue: confidence 0.58 < 0.70",
      metadata: { threshold: 0.7 },
    },
    {
      id: "aud-007",
      ts: isoOffset(-5.5),
      actorType: "system",
      actorRef: "SYS-SLA",
      role: "admin",
      action: "SLA_BREACH",
      caseId: "case-101-overdue",
      modelTier: "none",
      confidence: null,
      outputSummary: "24h officer SLA breached for case-101-overdue",
      metadata: { slaHours: 24 },
    },
    {
      id: "aud-008",
      ts: isoOffset(-6.3),
      actorType: "user",
      actorRef: "USR-3104",
      role: "user",
      action: "CONSENT_GIVEN",
      caseId: "case-102-insufficient",
      modelTier: "none",
      confidence: null,
      outputSummary: "Granted scopes upi_summary, bill_payments",
      metadata: { consentId: "cns-102" },
    },
    {
      id: "aud-009",
      ts: isoOffset(-6.1),
      actorType: "system",
      actorRef: "SYS-SCORE",
      role: "user",
      action: "PROFILE_BUILT",
      caseId: "case-102-insufficient",
      modelTier: "none",
      confidence: null,
      outputSummary: "Insufficient data (< 3 months); score omitted",
      metadata: { dataSufficient: false, monthsAnalyzed: 2 },
    },
    {
      id: "aud-010",
      ts: isoOffset(-6),
      actorType: "system",
      actorRef: "SYS-AI",
      role: "user",
      action: "AI_EXPLANATION",
      caseId: "case-102-insufficient",
      modelTier: "template",
      confidence: 0.42,
      outputSummary: "Served deterministic Odia template explanation",
      metadata: { reason: "INSUFFICIENT_DATA" },
    },
    {
      id: "aud-011",
      ts: isoOffset(-18.5),
      actorType: "system",
      actorRef: "SYS-AI",
      role: "user",
      action: "AI_EXPLANATION",
      caseId: "case-103-inforeq",
      modelTier: "groq",
      confidence: 0.79,
      outputSummary: "Generated EN explanation via Groq primary",
      metadata: { latencyMs: 620 },
    },
    {
      id: "aud-012",
      ts: isoOffset(-10),
      actorType: "officer",
      actorRef: "OFF-1042",
      role: "officer",
      action: "OFFICER_INFO_REQUESTED",
      caseId: "case-103-inforeq",
      modelTier: "none",
      confidence: null,
      outputSummary: "Requested EV charging receipts from borrower",
      metadata: { decision: "INFO_REQUESTED" },
    },
    {
      id: "aud-013",
      ts: isoOffset(-70),
      actorType: "officer",
      actorRef: "OFF-1042",
      role: "officer",
      action: "OFFICER_APPROVED",
      caseId: "case-104-approved",
      modelTier: "none",
      confidence: null,
      outputSummary: "Approved dairy cooperative referral",
      metadata: { lenderRef: "LND-MUDRA-COOP" },
    },
    {
      id: "aud-014",
      ts: isoOffset(-98),
      actorType: "officer",
      actorRef: "OFF-1042",
      role: "officer",
      action: "OFFICER_REJECTED",
      caseId: "case-105-rejected",
      modelTier: "none",
      confidence: null,
      outputSummary: "Rejected referral pending 60-day bill stabilization",
      metadata: { lenderRef: "LND-SVANIDHI" },
    },
    {
      id: "aud-015",
      ts: isoOffset(-2),
      actorType: "user",
      actorRef: "USR-6640",
      role: "user",
      action: "CONSENT_WITHDRAWN",
      caseId: "case-106-withdrawn",
      modelTier: "none",
      confidence: null,
      outputSummary: "Consent cns-106 withdrawn; 1 derived profile purged",
      metadata: { deletedProfilesCount: 1 },
    },
  ];

  // Add extra realistic masked events so pagination (25/page) exercises Page 1 and Page 2 cleanly
  const extraActions: AuditEvent[] = [];
  const sampleActors: Array<{
    actorType: AuditEvent["actorType"];
    actorRef: string;
    role: AuditEvent["role"];
  }> = [
    { actorType: "user", actorRef: "USR-4410", role: "user" },
    { actorType: "system", actorRef: "SYS-AI", role: "user" },
    { actorType: "helper", actorRef: "HLP-2190", role: "user" },
    { actorType: "officer", actorRef: "OFF-2088", role: "officer" },
    { actorType: "system", actorRef: "SYS-GUARD", role: "admin" },
  ];

  const actionCycle: AuditEvent["action"][] = [
    "CONSENT_GIVEN",
    "CONNECTOR_CALL",
    "PROFILE_BUILT",
    "AI_EXPLANATION",
    "AI_NEXT_STEPS",
    "REFERRAL_CREATED",
    "ASSIST_ENDED",
    "GUARDRAIL_BLOCK",
  ];

  for (let i = 0; i < 20; i++) {
    const actor = sampleActors[i % sampleActors.length]!;
    const action = actionCycle[i % actionCycle.length]!;
    const tier: AuditEvent["modelTier"] =
      action.startsWith("AI_")
        ? i % 3 === 0
          ? "nvidia"
          : i % 3 === 1
          ? "groq"
          : "template"
        : "none";

    extraActions.push({
      id: `aud-1${String(i + 10).padStart(2, "0")}`,
      ts: isoOffset(-(i + 1) * 3.5),
      actorType: actor.actorType,
      actorRef: actor.actorRef,
      role: actor.role,
      action,
      caseId:
        i % 2 === 0 ? "case-104-approved" : "case-105-rejected",
      modelTier: tier,
      confidence: tier === "none" ? null : Number((0.72 + (i % 5) * 0.04).toFixed(2)),
      outputSummary: `Synthetic masked event #${i + 1} (${action})`,
      metadata: { synthetic: true, batch: "demo-seed" },
    });
  }

  return [...baseEvents, ...extraActions].sort(
    (a, b) => Date.parse(b.ts) - Date.parse(a.ts)
  );
}

interface MockStore {
  cases: CaseSummary[];
  consents: Record<string, Consent>;
  connectorLogs: Record<string, ConnectorResult<unknown>[]>;
  auditEvents: AuditEvent[];
}

let store: MockStore | null = null;

function getStore(): MockStore {
  if (!store) {
    store = {
      cases: createInitialCases(),
      consents: createInitialConsents(),
      connectorLogs: createInitialConnectorLogs(),
      auditEvents: createInitialAuditEvents(),
    };
  }
  return store;
}

export function resetMockFallbackStore(): void {
  store = null;
}

export function getMockQueue(filter: QueueFilter, sort: QueueSort) {
  const s = getStore();
  const nowMs = Date.now();
  const sorted = filterAndSortQueue(s.cases, filter, sort, nowMs);
  const counts = computeQueueCounts(s.cases, nowMs);
  return {
    cases: sorted,
    counts,
  };
}

export function getMockCaseDetail(caseId: string) {
  const s = getStore();
  const found = s.cases.find((c) => c.id === caseId);
  if (!found) return null;
  const consent = found.consentId ? s.consents[found.consentId] ?? null : null;
  const connectorLogs = s.connectorLogs[caseId] ?? [];
  const auditEvents = s.auditEvents.filter((ev) => ev.caseId === caseId);
  return {
    case: found,
    consent,
    connectorLogs,
    auditEvents,
  };
}

export function applyMockOfficerDecision(params: {
  caseId: string;
  decision: "APPROVED" | "REJECTED" | "INFO_REQUESTED";
  reason: string;
  officerRef: string;
}): {
  caseId: string;
  status: CaseStatus;
  referral: Referral | null;
  decidedAt: string;
} {
  const s = getStore();
  const idx = s.cases.findIndex((c) => c.id === params.caseId);
  if (idx === -1) {
    throw new Error("NOT_FOUND");
  }
  const existing = s.cases[idx]!;
  const consent = existing.consentId ? s.consents[existing.consentId] : null;
  if (existing.status === "WITHDRAWN" || consent?.status === "WITHDRAWN") {
    throw new Error("CONSENT_WITHDRAWN");
  }

  const decidedAt = new Date().toISOString();
  const referral: Referral = {
    id: existing.referral?.id ?? `ref-${Date.now()}`,
    caseId: existing.id,
    lenderRef: existing.referral?.lenderRef ?? "LND-PARTNER-01",
    externalRef:
      params.decision === "APPROVED"
        ? `EXT-SYN-${Math.floor(10000 + Math.random() * 89999)}`
        : existing.referral?.externalRef ?? null,
    status: params.decision,
    officerId: params.officerRef,
    reason: params.reason,
    decidedAt,
    createdAt: existing.referral?.createdAt ?? decidedAt,
  };

  const updated: CaseSummary = {
    ...existing,
    status: params.decision,
    needsHuman: params.decision === "INFO_REQUESTED",
    referral,
    updatedAt: decidedAt,
    timeline: [
      ...existing.timeline,
      {
        status: params.decision,
        at: decidedAt,
        note: `${params.officerRef}: ${params.reason}`,
      },
    ],
  };

  s.cases[idx] = updated;

  const actionMap = {
    APPROVED: "OFFICER_APPROVED",
    REJECTED: "OFFICER_REJECTED",
    INFO_REQUESTED: "OFFICER_INFO_REQUESTED",
  } as const;

  s.auditEvents.unshift({
    id: `aud-${Date.now()}`,
    ts: decidedAt,
    actorType: "officer",
    actorRef: params.officerRef,
    role: "officer",
    action: actionMap[params.decision],
    caseId: existing.id,
    modelTier: "none",
    confidence: null,
    outputSummary: `Decision ${params.decision}: ${params.reason}`,
    metadata: { synthetic: true },
  });

  return {
    caseId: existing.id,
    status: params.decision,
    referral,
    decidedAt,
  };
}

export function getMockAuditEvents(params: {
  actor?: string;
  action?: string;
  caseId?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}) {
  const s = getStore();
  const actorQuery = (params.actor ?? "").trim().toLowerCase();
  const actionQuery = (params.action ?? "").trim();
  const caseQuery = (params.caseId ?? "").trim().toLowerCase();
  const fromMs = params.from ? Date.parse(`${params.from}T00:00:00.000Z`) : null;
  const toMs = params.to ? Date.parse(`${params.to}T23:59:59.999Z`) : null;

  const filtered = s.auditEvents.filter((ev) => {
    if (actorQuery && !ev.actorRef.toLowerCase().includes(actorQuery)) {
      return false;
    }
    if (actionQuery && ev.action !== actionQuery) {
      return false;
    }
    if (caseQuery && !(ev.caseId ?? "").toLowerCase().includes(caseQuery)) {
      return false;
    }
    const evMs = Date.parse(ev.ts);
    if (fromMs !== null && !Number.isNaN(fromMs) && evMs < fromMs) {
      return false;
    }
    if (toMs !== null && !Number.isNaN(toMs) && evMs > toMs) {
      return false;
    }
    return true;
  });

  const limit = Math.max(1, params.limit ?? 25);
  const page = Math.max(1, params.page ?? 1);
  const start = (page - 1) * limit;

  return {
    events: filtered.slice(start, start + limit),
    total: filtered.length,
    page,
    limit,
  };
}
