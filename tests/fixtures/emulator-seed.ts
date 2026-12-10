import {
  ReasonCode,
  type AuditEvent,
  type Lang,
  type ProfileReason,
  type FactorSubScore,
  type Role,
} from "@/lib/contracts";
import type {
  SeedCase,
  SeedConsent,
  SeedDataset,
  SeedHelper,
  SeedOfficerAction,
  SeedProfile,
  SeedReferral,
  SeedUser,
} from "@/lib/db/seed-data";

export interface TestAuthUserSpec {
  uid: string;
  email: string;
  password: string;
  role: Role;
  displayName: string;
  personaRef: string | null;
  preferredLang: Lang;
  userCategory: string | null;
  maskedRef: string;
}

export const TEST_FIXTURE_PASSWORD = "CreditSetuTest#2026";
export const TEST_USER_EMAIL = "test-user@example.test";
export const TEST_USER_2_EMAIL = "test-user-2@example.test";
export const TEST_USER_3_EMAIL = "test-user-3@example.test";
export const TEST_OFFICER_EMAIL = "test-officer@example.test";
export const TEST_OFFICER_2_EMAIL = "test-officer-2@example.test";
export const TEST_ADMIN_EMAIL = "test-admin@example.test";

export const TEST_AUTH_USERS: readonly TestAuthUserSpec[] = [
  {
    uid: "user-test-1",
    email: TEST_USER_EMAIL,
    password: TEST_FIXTURE_PASSWORD,
    role: "user",
    displayName: "Arjun Behera",
    personaRef: "gig-rider",
    preferredLang: "en",
    userCategory: "gig_worker",
    maskedRef: "usr_***t1",
  },
  {
    uid: "user-test-2",
    email: TEST_USER_2_EMAIL,
    password: TEST_FIXTURE_PASSWORD,
    role: "user",
    displayName: "Lakshmi Devi",
    personaRef: "small-farmer",
    preferredLang: "hi",
    userCategory: "farmer",
    maskedRef: "usr_***t2",
  },
  {
    uid: "user-test-3",
    email: TEST_USER_3_EMAIL,
    password: TEST_FIXTURE_PASSWORD,
    role: "user",
    displayName: "Meera Nayak",
    personaRef: "inconsistent-data",
    preferredLang: "or",
    userCategory: "other",
    maskedRef: "usr_***t3",
  },
  {
    uid: "officer-test-1",
    email: TEST_OFFICER_EMAIL,
    password: TEST_FIXTURE_PASSWORD,
    role: "officer",
    displayName: "Rohan Verma (Officer)",
    personaRef: null,
    preferredLang: "en",
    userCategory: null,
    maskedRef: "off_***t1",
  },
  {
    uid: "officer-test-2",
    email: TEST_OFFICER_2_EMAIL,
    password: TEST_FIXTURE_PASSWORD,
    role: "officer",
    displayName: "Priya Patra (Officer)",
    personaRef: null,
    preferredLang: "or",
    userCategory: null,
    maskedRef: "off_***t2",
  },
  {
    uid: "admin-test-1",
    email: TEST_ADMIN_EMAIL,
    password: TEST_FIXTURE_PASSWORD,
    role: "admin",
    displayName: "Ananya Rao (Admin)",
    personaRef: null,
    preferredLang: "en",
    userCategory: null,
    maskedRef: "adm_***t1",
  },
] as const;

export const TEST_USERS_BY_ID: Record<string, SeedUser> = {
  "user-test-1": {
    id: "user-test-1",
    role: "user",
    maskedRef: "usr_***t1",
    preferredLang: "en",
    personaRef: "kirana-lakshmi",
    email: TEST_USER_EMAIL,
  },
  "user-test-2": {
    id: "user-test-2",
    role: "user",
    maskedRef: "usr_***t2",
    preferredLang: "hi",
    personaRef: "artisan-ramesh",
    email: TEST_USER_2_EMAIL,
  },
  "user-test-3": {
    id: "user-test-3",
    role: "user",
    maskedRef: "usr_***t3",
    preferredLang: "or",
    personaRef: "thin-file-meera",
    email: TEST_USER_3_EMAIL,
  },
  "officer-test-1": {
    id: "officer-test-1",
    role: "officer",
    maskedRef: "off_***t1",
    preferredLang: "en",
    personaRef: null,
    email: TEST_OFFICER_EMAIL,
  },
  "officer-test-2": {
    id: "officer-test-2",
    role: "officer",
    maskedRef: "off_***t2",
    preferredLang: "hi",
    personaRef: null,
    email: TEST_OFFICER_2_EMAIL,
  },
  "admin-test-1": {
    id: "admin-test-1",
    role: "admin",
    maskedRef: "adm_***t1",
    preferredLang: "en",
    personaRef: null,
    email: TEST_ADMIN_EMAIL,
  },
};

export function createTestSeedDataset(nowMs = Date.now()): SeedDataset {
  const hours = (h: number) => new Date(nowMs + h * 3600_000).toISOString();
  const days = (d: number) => new Date(nowMs + d * 86400_000).toISOString();

  const consent1 = "11111111-1111-4111-8111-111111111101";
  const consent2 = "11111111-1111-4111-8111-111111111102";
  const consent3 = "11111111-1111-4111-8111-111111111103";
  const consent4 = "11111111-1111-4111-8111-111111111104";
  const consent5 = "11111111-1111-4111-8111-111111111105";
  const consent6 = "11111111-1111-4111-8111-111111111106";

  const profile2 = "22222222-2222-4222-8222-222222222202";
  const profile3 = "22222222-2222-4222-8222-222222222203";
  const profile4 = "22222222-2222-4222-8222-222222222204";
  const profile5 = "22222222-2222-4222-8222-222222222205";
  const profile6 = "22222222-2222-4222-8222-222222222206";

  const case1 = "33333333-3333-4333-8333-333333333301";
  const case2 = "33333333-3333-4333-8333-333333333302";
  const case3 = "33333333-3333-4333-8333-333333333303";
  const case4 = "33333333-3333-4333-8333-333333333304";
  const case5 = "33333333-3333-4333-8333-333333333305";
  const case6 = "33333333-3333-4333-8333-333333333306";

  const ref2 = "44444444-4444-4444-8444-444444444402";
  const ref3 = "44444444-4444-4444-8444-444444444403";
  const ref4 = "44444444-4444-4444-8444-444444444404";
  const ref5 = "44444444-4444-4444-8444-444444444405";
  const ref6 = "44444444-4444-4444-8444-444444444406";

  const users: SeedUser[] = Object.values(TEST_USERS_BY_ID);

  const helpers: SeedHelper[] = [
    {
      id: "CSC-OD-104",
      displayLabel: "CSC Sakhi Kendra — Cuttack #104",
      centreCode: "OD-CTC-104",
      active: true,
    },
    {
      id: "CSC-UP-209",
      displayLabel: "CSC Gramin Kendra — Varanasi #209",
      centreCode: "UP-VNS-209",
      active: true,
    },
  ];

  const baseSubScores: FactorSubScore[] = [
    { factor: "income_stability", rawScore: 76, weight: 0.3, weightedScore: 22.8 },
    { factor: "inflow_outflow_ratio", rawScore: 72, weight: 0.25, weightedScore: 18 },
    { factor: "savings_regularity", rawScore: 68, weight: 0.2, weightedScore: 13.6 },
    { factor: "bill_consistency", rawScore: 80, weight: 0.15, weightedScore: 12 },
    { factor: "txn_diversity", rawScore: 64, weight: 0.1, weightedScore: 6.4 },
  ];

  const consents: SeedConsent[] = [
    {
      id: consent1,
      userId: "user-test-1",
      scopes: ["upi_summary", "bill_payments"],
      purpose: "Cash-flow credit readiness check for micro-enterprise working capital",
      dataTypes: ["MONTHLY_INFLOW_OUTFLOW", "UTILITY_BILLS"],
      fiTypes: ["DEPOSIT", "UPI"],
      validFrom: hours(-2),
      validTo: days(90),
      status: "ACTIVE",
      lang: "en",
      helperId: null,
      withdrawnAt: null,
      createdAt: hours(-2),
    },
    {
      id: consent2,
      userId: "user-test-2",
      scopes: ["upi_summary", "ledger", "assisted_help"],
      purpose: "Artisan loom working-capital referral review",
      dataTypes: ["MONTHLY_INFLOW_OUTFLOW", "KHATA_SUMMARY"],
      fiTypes: ["DEPOSIT", "UPI"],
      validFrom: hours(-12),
      validTo: days(90),
      status: "ACTIVE",
      lang: "hi",
      helperId: "CSC-UP-209",
      withdrawnAt: null,
      createdAt: hours(-12),
    },
    {
      id: consent3,
      userId: "user-test-1",
      scopes: ["upi_summary", "ledger", "bill_payments"],
      purpose: "Kirana inventory credit readiness referral",
      dataTypes: ["MONTHLY_INFLOW_OUTFLOW", "UTILITY_BILLS", "KHATA_SUMMARY"],
      fiTypes: ["DEPOSIT", "UPI"],
      validFrom: hours(-72),
      validTo: days(87),
      status: "ACTIVE",
      lang: "en",
      helperId: null,
      withdrawnAt: null,
      createdAt: hours(-72),
    },
    {
      id: consent4,
      userId: "user-test-2",
      scopes: ["upi_summary"],
      purpose: "Equipment expansion credit check",
      dataTypes: ["MONTHLY_INFLOW_OUTFLOW"],
      fiTypes: ["UPI"],
      validFrom: hours(-96),
      validTo: days(86),
      status: "ACTIVE",
      lang: "hi",
      helperId: null,
      withdrawnAt: null,
      createdAt: hours(-96),
    },
    {
      id: consent5,
      userId: "user-test-3",
      scopes: ["upi_summary", "bill_payments", "assisted_help"],
      purpose: "Tailoring shop cash-flow readiness review",
      dataTypes: ["MONTHLY_INFLOW_OUTFLOW", "UTILITY_BILLS"],
      fiTypes: ["DEPOSIT", "UPI"],
      validFrom: hours(-18),
      validTo: days(89),
      status: "ACTIVE",
      lang: "or",
      helperId: "CSC-OD-104",
      withdrawnAt: null,
      createdAt: hours(-18),
    },
    {
      id: consent6,
      userId: "user-test-3",
      scopes: ["upi_summary"],
      purpose: "Urgent seasonal stock credit review",
      dataTypes: ["MONTHLY_INFLOW_OUTFLOW"],
      fiTypes: ["UPI"],
      validFrom: hours(-40),
      validTo: days(88),
      status: "ACTIVE",
      lang: "or",
      helperId: "CSC-OD-104",
      withdrawnAt: null,
      createdAt: hours(-40),
    },
  ];

  const makeReasons = (items: ProfileReason[]): ProfileReason[] => items;

  const profiles: SeedProfile[] = [
    {
      id: profile2,
      userId: "user-test-2",
      consentId: consent2,
      personaRef: "artisan-ramesh",
      score: 54,
      band: "BUILDING",
      reasons: makeReasons([
        { code: ReasonCode.THIN_FILE, weight: 0.4, direction: "negative" },
        { code: ReasonCode.IRREGULAR_SAVINGS, weight: 0.35, direction: "negative" },
      ]),
      subScores: baseSubScores,
      dataSufficient: false,
      sourcesUsed: ["upi_summary", "ledger"],
      degraded: false,
      synthetic: true,
      expiresAt: days(30),
      builtAt: hours(-11),
    },
    {
      id: profile3,
      userId: "user-test-1",
      consentId: consent3,
      personaRef: "kirana-lakshmi",
      score: 78,
      band: "STRONG",
      reasons: makeReasons([
        { code: ReasonCode.NO_CREDIT_HISTORY, weight: 0.2, direction: "neutral" },
      ]),
      subScores: baseSubScores,
      dataSufficient: true,
      sourcesUsed: ["upi_summary", "ledger", "bill_payments"],
      degraded: false,
      synthetic: true,
      expiresAt: days(30),
      builtAt: hours(-70),
    },
    {
      id: profile4,
      userId: "user-test-2",
      consentId: consent4,
      personaRef: "artisan-ramesh",
      score: 41,
      band: "EARLY",
      reasons: makeReasons([
        { code: ReasonCode.HIGH_OUTFLOW_RATIO, weight: 0.45, direction: "negative" },
        { code: ReasonCode.MISSED_BILL_PAYMENTS, weight: 0.3, direction: "negative" },
      ]),
      subScores: baseSubScores,
      dataSufficient: true,
      sourcesUsed: ["upi_summary"],
      degraded: false,
      synthetic: true,
      expiresAt: days(30),
      builtAt: hours(-94),
    },
    {
      id: profile5,
      userId: "user-test-3",
      consentId: consent5,
      personaRef: "thin-file-meera",
      score: 62,
      band: "READY",
      reasons: makeReasons([
        { code: ReasonCode.THIN_FILE, weight: 0.35, direction: "negative" },
        { code: ReasonCode.LOW_TXN_DIVERSITY, weight: 0.25, direction: "negative" },
      ]),
      subScores: baseSubScores,
      dataSufficient: true,
      sourcesUsed: ["upi_summary", "bill_payments"],
      degraded: false,
      synthetic: true,
      expiresAt: days(30),
      builtAt: hours(-17),
    },
    {
      id: profile6,
      userId: "user-test-3",
      consentId: consent6,
      personaRef: "thin-file-meera",
      score: 51,
      band: "BUILDING",
      reasons: makeReasons([
        { code: ReasonCode.INSUFFICIENT_DATA, weight: 0.5, direction: "negative" },
      ]),
      subScores: baseSubScores,
      dataSufficient: false,
      sourcesUsed: ["upi_summary"],
      degraded: true,
      synthetic: true,
      expiresAt: days(30),
      builtAt: hours(-39),
    },
  ];

  const cases: SeedCase[] = [
    {
      id: case1,
      userId: "user-test-1",
      maskedUserRef: "usr_***t1",
      consentId: consent1,
      profileId: null,
      personaRef: "kirana-lakshmi",
      lang: "en",
      status: "CONSENT_RECORDED",
      userQuery: "Can I qualify for a Rs 25,000 kirana working capital loan?",
      helperId: null,
      assistedMode: false,
      explanation: null,
      aiTier: "none",
      confidence: null,
      needsHuman: false,
      escalationReason: null,
      timeline: [
        { status: "SUBMITTED", at: hours(-2), note: "Case initiated" },
        { status: "CONSENT_RECORDED", at: hours(-2), note: "Consent recorded" },
      ],
      slaDueAt: hours(22),
      slaBreached: false,
      createdAt: hours(-2),
      updatedAt: hours(-2),
    },
    {
      id: case2,
      userId: "user-test-2",
      maskedUserRef: "usr_***t2",
      consentId: consent2,
      profileId: profile2,
      personaRef: "artisan-ramesh",
      lang: "hi",
      status: "NEEDS_OFFICER",
      userQuery: "क्या मुझे करघा सामग्री के लिए 20,000 रुपये का ऋण मिल सकता है?",
      helperId: "CSC-UP-209",
      assistedMode: true,
      explanation: {
        explanation:
          "आपका नकदी प्रवाह स्कोर 54 (BUILDING) है। अतिरिक्त बचत रिकॉर्ड और मानव अधिकारी समीक्षा की आवश्यकता है।",
        reasons: [
          { code: ReasonCode.THIN_FILE, plain_text: "औपचारिक क्रेडिट इतिहास सीमित है।" },
          { code: ReasonCode.IRREGULAR_SAVINGS, plain_text: "मासिक बचत में उतार-चढ़ाव देखा गया।" },
        ],
        next_steps: [
          {
            id: "step-1",
            title: "लगातार UPI बिक्री दर्ज करें",
            why: "नियमित इनफ्लो स्कोर बढ़ाता है",
            effort: "low",
          },
        ],
        confidence: 0.62,
        needs_human: true,
        language: "hi",
        tier: "groq",
        synthetic: true,
      },
      aiTier: "groq",
      confidence: 0.62,
      needsHuman: true,
      escalationReason: "Confidence 0.62 below threshold 0.70; insufficient data",
      timeline: [
        { status: "CONSENT_RECORDED", at: hours(-12) },
        { status: "PROFILE_BUILT", at: hours(-11) },
        { status: "NEEDS_OFFICER", at: hours(-10), note: "Auto-escalated for officer review" },
      ],
      slaDueAt: hours(14),
      slaBreached: false,
      createdAt: hours(-12),
      updatedAt: hours(-10),
    },
    {
      id: case3,
      userId: "user-test-1",
      maskedUserRef: "usr_***t1",
      consentId: consent3,
      profileId: profile3,
      personaRef: "kirana-lakshmi",
      lang: "en",
      status: "APPROVED",
      userQuery: "Need working capital for festival stock replenishment",
      helperId: null,
      assistedMode: false,
      explanation: {
        explanation:
          "Your cash-flow readiness score is 78 (STRONG), supported by steady monthly inflows and consistent utility bill payments.",
        reasons: [
          {
            code: ReasonCode.NO_CREDIT_HISTORY,
            plain_text: "No formal bureau loan history, offset by strong cash-flow consistency.",
          },
        ],
        next_steps: [
          {
            id: "step-1",
            title: "Review lender terms",
            why: "Confirm repayment schedule fits weekly cash inflows",
            effort: "low",
          },
        ],
        confidence: 0.91,
        needs_human: false,
        language: "en",
        tier: "groq",
        synthetic: true,
      },
      aiTier: "groq",
      confidence: 0.91,
      needsHuman: false,
      escalationReason: null,
      timeline: [
        { status: "CONSENT_RECORDED", at: hours(-72) },
        { status: "PROFILE_BUILT", at: hours(-70) },
        { status: "EXPLAINED", at: hours(-69) },
        { status: "NEEDS_OFFICER", at: hours(-68) },
        { status: "APPROVED", at: hours(-60), note: "Consistent daily UPI inflow verified" },
      ],
      slaDueAt: hours(-48),
      slaBreached: false,
      createdAt: hours(-72),
      updatedAt: hours(-60),
    },
    {
      id: case4,
      userId: "user-test-2",
      maskedUserRef: "usr_***t2",
      consentId: consent4,
      profileId: profile4,
      personaRef: "artisan-ramesh",
      lang: "hi",
      status: "REJECTED",
      userQuery: "Need 50,000 loan for new power loom",
      helperId: null,
      assistedMode: false,
      explanation: {
        explanation:
          "आपका स्कोर 41 (EARLY) है। उच्च खर्च अनुपात और छूटे हुए बिल भुगतान के कारण अभी ऋण अनुशंसित नहीं है।",
        reasons: [
          {
            code: ReasonCode.HIGH_OUTFLOW_RATIO,
            plain_text: "मासिक आय की तुलना में खर्च अधिक है।",
          },
        ],
        next_steps: [
          {
            id: "step-1",
            title: "समय पर बिजली बिल भुगतान करें",
            why: "लगातार 3 महीने बिल भुगतान से स्कोर सुधरेगा",
            effort: "medium",
          },
        ],
        confidence: 0.84,
        needs_human: false,
        language: "hi",
        tier: "nvidia",
        synthetic: true,
      },
      aiTier: "nvidia",
      confidence: 0.84,
      needsHuman: false,
      escalationReason: null,
      timeline: [
        { status: "CONSENT_RECORDED", at: hours(-96) },
        { status: "PROFILE_BUILT", at: hours(-94) },
        { status: "NEEDS_OFFICER", at: hours(-93) },
        { status: "REJECTED", at: hours(-80), note: "Outflow ratio exceeds lender cap" },
      ],
      slaDueAt: hours(-72),
      slaBreached: false,
      createdAt: hours(-96),
      updatedAt: hours(-80),
    },
    {
      id: case5,
      userId: "user-test-3",
      maskedUserRef: "usr_***t3",
      consentId: consent5,
      profileId: profile5,
      personaRef: "thin-file-meera",
      lang: "or",
      status: "INFO_REQUESTED",
      userQuery: "ସିଲେଇ ମେସିନ୍ ପାଇଁ ଋଣ ଦରକାର",
      helperId: "CSC-OD-104",
      assistedMode: true,
      explanation: {
        explanation:
          "ଆପଣଙ୍କର କ୍ୟାସ୍-ଫ୍ଲୋ ସ୍କୋର 62 (READY) ଅଟେ। ଅଧିକ ବିବରଣୀ ପାଇଁ ଅଧିକାରୀଙ୍କ ସମୀକ୍ଷା ଚାଲିଛି।",
        reasons: [
          {
            code: ReasonCode.THIN_FILE,
            plain_text: "ଆନୁଷ୍ଠାନିକ କ୍ରେଡିଟ୍ ତଥ୍ୟ କମ୍ ଅଛି।",
          },
        ],
        next_steps: [
          {
            id: "step-1",
            title: "ବିଦ୍ୟୁତ୍ ବିଲ୍ ରସିଦ୍ ଯୋଡନ୍ତୁ",
            why: "ଅଧିକାରୀ ଯାଞ୍ଚ ପାଇଁ ସହାୟକ ହେବ",
            effort: "low",
          },
        ],
        confidence: 0.78,
        needs_human: false,
        language: "or",
        tier: "template",
        synthetic: true,
      },
      aiTier: "template",
      confidence: 0.78,
      needsHuman: false,
      escalationReason: null,
      timeline: [
        { status: "CONSENT_RECORDED", at: hours(-18) },
        { status: "PROFILE_BUILT", at: hours(-17) },
        { status: "NEEDS_OFFICER", at: hours(-16) },
        {
          status: "INFO_REQUESTED",
          at: hours(-10),
          note: "Please confirm 2 months of utility receipts via CSC helper",
        },
      ],
      slaDueAt: hours(8),
      slaBreached: false,
      createdAt: hours(-18),
      updatedAt: hours(-10),
    },
    {
      id: case6,
      userId: "user-test-3",
      maskedUserRef: "usr_***t3",
      consentId: consent6,
      profileId: profile6,
      personaRef: "thin-file-meera",
      lang: "or",
      status: "NEEDS_OFFICER",
      userQuery: "Need urgent seasonal stock credit support",
      helperId: "CSC-OD-104",
      assistedMode: true,
      explanation: {
        explanation:
          "ସ୍କୋର 51 (BUILDING) ଅଟେ। ତଥ୍ୟ ଅସମ୍ପୂର୍ଣ୍ଣ ଥିବାରୁ ଅଧିକାରୀ ସମୀକ୍ଷା ଆବଶ୍ୟକ।",
        reasons: [
          {
            code: ReasonCode.INSUFFICIENT_DATA,
            plain_text: "ପର୍ଯ୍ୟାପ୍ତ କାରବାର ତଥ୍ୟ ମିଳିନାହିଁ।",
          },
        ],
        next_steps: [
          {
            id: "step-1",
            title: "ଅଧିକାରୀ ସମୀକ୍ଷା ପାଇଁ ଅପେକ୍ଷା କରନ୍ତୁ",
            why: "ମାନବ ଯାଞ୍ଚ ଚାଲିଛି",
            effort: "low",
          },
        ],
        confidence: 0.55,
        needs_human: true,
        language: "or",
        tier: "template",
        synthetic: true,
      },
      aiTier: "template",
      confidence: 0.55,
      needsHuman: true,
      escalationReason: "SLA overdue case for F8 verification; insufficient data",
      timeline: [
        { status: "CONSENT_RECORDED", at: hours(-40) },
        { status: "PROFILE_BUILT", at: hours(-39) },
        { status: "NEEDS_OFFICER", at: hours(-38), note: "Escalated for officer review" },
      ],
      slaDueAt: hours(-14),
      slaBreached: true,
      createdAt: hours(-40),
      updatedAt: hours(-38),
    },
  ];

  const referrals: SeedReferral[] = [
    {
      id: ref2,
      caseId: case2,
      userId: "user-test-2",
      lenderRef: "GRAMIN-MFI-01",
      externalRef: "REF-TEST-2002",
      status: "NEEDS_OFFICER",
      officerId: null,
      reason: null,
      decidedAt: null,
      createdAt: hours(-10),
    },
    {
      id: ref3,
      caseId: case3,
      userId: "user-test-1",
      lenderRef: "SAHAYOG-NBFC-02",
      externalRef: "REF-TEST-2003",
      status: "APPROVED",
      officerId: "officer-test-1",
      reason: "Consistent daily UPI inflow verified with complete utility bill history.",
      decidedAt: hours(-60),
      createdAt: hours(-68),
    },
    {
      id: ref4,
      caseId: case4,
      userId: "user-test-2",
      lenderRef: "GRAMIN-MFI-01",
      externalRef: "REF-TEST-2004",
      status: "REJECTED",
      officerId: "officer-test-2",
      reason: "Monthly outflow ratio exceeds 85% threshold; recommended 3-month stabilization.",
      decidedAt: hours(-80),
      createdAt: hours(-93),
    },
    {
      id: ref5,
      caseId: case5,
      userId: "user-test-3",
      lenderRef: "UDYAM-COOP-03",
      externalRef: "REF-TEST-2005",
      status: "INFO_REQUESTED",
      officerId: "officer-test-1",
      reason: "Please provide two additional months of utility payment confirmation.",
      decidedAt: hours(-10),
      createdAt: hours(-16),
    },
    {
      id: ref6,
      caseId: case6,
      userId: "user-test-3",
      lenderRef: "UDYAM-COOP-03",
      externalRef: "REF-TEST-2006",
      status: "NEEDS_OFFICER",
      officerId: null,
      reason: null,
      decidedAt: null,
      createdAt: hours(-38),
    },
  ];

  const officerActions: SeedOfficerAction[] = [
    {
      id: "55555555-5555-4555-8555-555555555503",
      caseId: case3,
      referralId: ref3,
      officerId: "officer-test-1",
      decision: "APPROVED",
      reason: "Consistent daily UPI inflow verified with complete utility bill history.",
      createdAt: hours(-60),
    },
    {
      id: "55555555-5555-4555-8555-555555555504",
      caseId: case4,
      referralId: ref4,
      officerId: "officer-test-2",
      decision: "REJECTED",
      reason: "Monthly outflow ratio exceeds 85% threshold; recommended 3-month stabilization.",
      createdAt: hours(-80),
    },
    {
      id: "55555555-5555-4555-8555-555555555505",
      caseId: case5,
      referralId: ref5,
      officerId: "officer-test-1",
      decision: "INFO_REQUESTED",
      reason: "Please provide two additional months of utility payment confirmation.",
      createdAt: hours(-10),
    },
  ];

  const auditLogs: AuditEvent[] = [
    {
      id: "66666666-6666-4666-8666-666666666601",
      ts: hours(-72),
      actorType: "user",
      actorRef: "usr_***t1",
      role: "user",
      action: "CONSENT_GIVEN",
      caseId: case3,
      modelTier: "none",
      confidence: null,
      inputHash: "seed-hash-c3",
      outputSummary: "Consent granted for upi_summary, ledger, bill_payments",
      metadata: { lang: "en", synthetic: true },
    },
    {
      id: "66666666-6666-4666-8666-666666666602",
      ts: hours(-60),
      actorType: "officer",
      actorRef: "off_***t1",
      role: "officer",
      action: "OFFICER_APPROVED",
      caseId: case3,
      modelTier: "none",
      confidence: null,
      inputHash: "seed-hash-o3",
      outputSummary: "Officer approved case referral",
      metadata: { decision: "APPROVED", synthetic: true },
    },
    {
      id: "66666666-6666-4666-8666-666666666603",
      ts: hours(-38),
      actorType: "system",
      actorRef: "sys_***00",
      role: "user",
      action: "LOW_CONFIDENCE_ESCALATION",
      caseId: case6,
      modelTier: "template",
      confidence: 0.55,
      inputHash: "seed-hash-c6",
      outputSummary: "Escalated to officer due to low confidence and insufficient data",
      metadata: { threshold: 0.7, synthetic: true },
    },
    {
      id: "66666666-6666-4666-8666-666666666604",
      ts: hours(-14),
      actorType: "system",
      actorRef: "sys_***00",
      role: "officer",
      action: "SLA_BREACH",
      caseId: case6,
      modelTier: "none",
      confidence: null,
      inputHash: "seed-hash-sla6",
      outputSummary: "Case exceeded 24h SLA window while awaiting officer review",
      metadata: { slaHours: 24, synthetic: true },
    },
  ];

  return {
    users,
    helpers,
    consents,
    profiles,
    cases,
    referrals,
    officerActions,
    auditLogs,
  };
}
