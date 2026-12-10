import {
  type BureauScenario,
  type CashflowProfile,
  type ConsentScope,
  type FactorSubScore,
  type ProfileReason,
  ReasonCode,
  type ScoreBand,
} from "@/lib/contracts";
import {
  type BillPaymentSummary,
  getPersonaByRef,
  type MonthlyCashflow,
} from "@/data/personas";

export const DATA_SOURCE_SCOPES: readonly ConsentScope[] = [
  "upi_summary",
  "ledger",
  "bill_payments",
] as const;

export const MIN_MONTHS_REQUIRED = 3;
export const MIN_SOURCES_REQUIRED = 2;

export const BASE_FACTOR_WEIGHTS = {
  income_stability: 0.3,
  inflow_outflow_ratio: 0.25,
  savings_regularity: 0.2,
  bill_consistency: 0.15,
  txn_diversity: 0.1,
} as const;

export type FactorKey = keyof typeof BASE_FACTOR_WEIGHTS;

export interface MonthlyCashflowInput {
  month: string;
  inflow: number;
  outflow: number;
  counterparties?: string[];
  categories?: string[];
}

export interface ComputeCashflowProfileInput {
  userId: string;
  personaRef: string;
  sourcesConsented: ConsentScope[];
  upiMonthly?: MonthlyCashflowInput[];
  ledgerMonthly?: MonthlyCashflowInput[];
  billPayments?: Pick<BillPaymentSummary, "totalBills" | "onTimeBills">;
  bureauScenario?: BureauScenario;
  highUtilisation?: boolean;
  manyEnquiries?: boolean;
  builtAt?: string;
  id?: string;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function scoreToBand(score: number): ScoreBand {
  const clamped = clamp(Math.round(score), 0, 100);
  if (clamped < 40) return "EARLY";
  if (clamped < 60) return "BUILDING";
  if (clamped < 80) return "READY";
  return "STRONG";
}

export function hasLedgerUpiContradiction(
  upiMonthly: MonthlyCashflowInput[],
  ledgerMonthly: MonthlyCashflowInput[]
): boolean {
  if (upiMonthly.length === 0 || ledgerMonthly.length === 0) return false;
  const ledgerByMonth = new Map<string, MonthlyCashflowInput>();
  for (const row of ledgerMonthly) {
    ledgerByMonth.set(row.month, row);
  }
  let contradictions = 0;
  let overlaps = 0;
  for (const upi of upiMonthly) {
    const ledger = ledgerByMonth.get(upi.month);
    if (!ledger) continue;
    overlaps += 1;
    const maxIn = Math.max(upi.inflow, ledger.inflow, 1);
    const maxOut = Math.max(upi.outflow, ledger.outflow, 1);
    const inDiff = Math.abs(upi.inflow - ledger.inflow) / maxIn;
    const outDiff = Math.abs(upi.outflow - ledger.outflow) / maxOut;
    if (inDiff > 0.5 || outDiff > 0.5) {
      contradictions += 1;
    }
  }
  return overlaps > 0 && contradictions / overlaps >= 0.5;
}

function mergeMonthlySeries(
  upiMonthly: MonthlyCashflowInput[] | undefined,
  ledgerMonthly: MonthlyCashflowInput[] | undefined,
  useUpi: boolean,
  useLedger: boolean
): MonthlyCashflow[] {
  const monthMap = new Map<
    string,
    {
      upi?: MonthlyCashflowInput;
      ledger?: MonthlyCashflowInput;
    }
  >();

  if (useUpi && upiMonthly) {
    for (const row of upiMonthly) {
      const existing = monthMap.get(row.month) ?? {};
      existing.upi = row;
      monthMap.set(row.month, existing);
    }
  }

  if (useLedger && ledgerMonthly) {
    for (const row of ledgerMonthly) {
      const existing = monthMap.get(row.month) ?? {};
      existing.ledger = row;
      monthMap.set(row.month, existing);
    }
  }

  const sortedMonths = Array.from(monthMap.keys()).sort();
  return sortedMonths.map((month) => {
    const entry = monthMap.get(month)!;
    const upi = entry.upi;
    const ledger = entry.ledger;
    const inflow =
      upi && ledger
        ? (upi.inflow + ledger.inflow) / 2
        : (upi?.inflow ?? ledger?.inflow ?? 0);
    const outflow =
      upi && ledger
        ? (upi.outflow + ledger.outflow) / 2
        : (upi?.outflow ?? ledger?.outflow ?? 0);

    const counterparties = Array.from(
      new Set([...(upi?.counterparties ?? []), ...(ledger?.counterparties ?? [])])
    ).sort();
    const categories = Array.from(
      new Set([...(upi?.categories ?? []), ...(ledger?.categories ?? [])])
    ).sort();

    return {
      month,
      inflow,
      outflow,
      counterparties,
      categories,
    };
  });
}

function computeIncomeStabilityScore(months: MonthlyCashflow[]): number {
  if (months.length === 0) return 0;
  const inflows = months.map((m) => Math.max(0, m.inflow));
  const mean = inflows.reduce((sum, v) => sum + v, 0) / inflows.length;
  if (mean <= 0) return 0;
  const variance =
    inflows.reduce((sum, v) => sum + (v - mean) ** 2, 0) / inflows.length;
  const cv = Math.sqrt(variance) / mean;
  return clamp(Math.round((1 - cv / 0.8) * 100), 0, 100);
}

function computeInflowOutflowRatioScore(months: MonthlyCashflow[]): number {
  const totalInflow = months.reduce((sum, m) => sum + Math.max(0, m.inflow), 0);
  const totalOutflow = months.reduce((sum, m) => sum + Math.max(0, m.outflow), 0);
  if (totalInflow <= 0) return 0;
  const outflowRatio = totalOutflow / totalInflow;
  return clamp(Math.round(((1.05 - outflowRatio) / (1.05 - 0.5)) * 100), 0, 100);
}

function computeSavingsRegularityScore(months: MonthlyCashflow[]): number {
  if (months.length === 0) return 0;
  const positiveMonths = months.filter((m) => m.inflow - m.outflow > 0).length;
  return clamp(Math.round((positiveMonths / months.length) * 100), 0, 100);
}

function computeBillConsistencyScore(
  bills: Pick<BillPaymentSummary, "totalBills" | "onTimeBills">
): number {
  if (bills.totalBills <= 0) return 0;
  return clamp(Math.round((bills.onTimeBills / bills.totalBills) * 100), 0, 100);
}

function computeTxnDiversityScore(months: MonthlyCashflow[]): number {
  const counterparties = new Set<string>();
  const categories = new Set<string>();
  for (const m of months) {
    for (const cp of m.counterparties) counterparties.add(cp);
    for (const cat of m.categories) categories.add(cat);
  }
  const cpScore = Math.min(counterparties.size / 15, 1) * 60;
  const catScore = Math.min(categories.size / 5, 1) * 40;
  return clamp(Math.round(cpScore + catScore), 0, 100);
}

export function computeCashflowProfile(
  input: ComputeCashflowProfileInput
): CashflowProfile {
  const uniqueSources = Array.from(new Set(input.sourcesConsented));
  const dataSourcesUsed = DATA_SOURCE_SCOPES.filter((s) =>
    uniqueSources.includes(s)
  );
  const useUpi = dataSourcesUsed.includes("upi_summary");
  const useLedger = dataSourcesUsed.includes("ledger");
  const useBills = dataSourcesUsed.includes("bill_payments");

  const mergedMonthly = mergeMonthlySeries(
    input.upiMonthly,
    input.ledgerMonthly,
    useUpi,
    useLedger
  );
  const monthsAnalyzed = mergedMonthly.length;
  const builtAt = input.builtAt ?? new Date().toISOString();

  const partialSources =
    dataSourcesUsed.length > 0 && dataSourcesUsed.length < DATA_SOURCE_SCOPES.length;

  // F5 gate: require >= 2 consented data sources and >= 3 months of cash-flow data.
  if (
    dataSourcesUsed.length < MIN_SOURCES_REQUIRED ||
    monthsAnalyzed < MIN_MONTHS_REQUIRED
  ) {
    return {
      ...(input.id ? { id: input.id } : {}),
      userId: input.userId,
      personaRef: input.personaRef,
      score: null,
      band: null,
      reasons: [
        {
          code: ReasonCode.INSUFFICIENT_DATA,
          weight: 1,
          direction: "negative",
        },
      ],
      subScores: [],
      dataSufficient: false,
      sourcesUsed: dataSourcesUsed,
      degraded: partialSources,
      monthsAnalyzed,
      bureauScenario: input.bureauScenario,
      builtAt,
      synthetic: true,
    };
  }

  const billAvailable =
    useBills && input.billPayments != null && input.billPayments.totalBills > 0;

  const rawScores: Record<FactorKey, number> = {
    income_stability: computeIncomeStabilityScore(mergedMonthly),
    inflow_outflow_ratio: computeInflowOutflowRatioScore(mergedMonthly),
    savings_regularity: computeSavingsRegularityScore(mergedMonthly),
    bill_consistency: billAvailable
      ? computeBillConsistencyScore(input.billPayments!)
      : 0,
    txn_diversity: computeTxnDiversityScore(mergedMonthly),
  };

  const activeFactors: Record<FactorKey, boolean> = {
    income_stability: true,
    inflow_outflow_ratio: true,
    savings_regularity: true,
    bill_consistency: billAvailable,
    txn_diversity: true,
  };

  const activeWeightSum = (Object.keys(BASE_FACTOR_WEIGHTS) as FactorKey[]).reduce(
    (sum, key) => (activeFactors[key] ? sum + BASE_FACTOR_WEIGHTS[key] : sum),
    0
  );

  let weightedSum = 0;
  const subScores: FactorSubScore[] = (
    Object.keys(BASE_FACTOR_WEIGHTS) as FactorKey[]
  ).map((factor) => {
    const isActive = activeFactors[factor];
    const effectiveWeight = isActive
      ? BASE_FACTOR_WEIGHTS[factor] / activeWeightSum
      : 0;
    const rawScore = isActive ? rawScores[factor] : 0;
    const weightedScore = rawScore * effectiveWeight;
    weightedSum += weightedScore;
    return {
      factor,
      rawScore,
      weight: roundTo(effectiveWeight, 4),
      weightedScore: roundTo(weightedScore, 2),
    };
  });

  const score = clamp(Math.round(weightedSum), 0, 100);
  const band = scoreToBand(score);

  const weightByFactor = new Map<FactorKey, number>(
    subScores.map((s) => [s.factor, s.weight])
  );

  const reasons: ProfileReason[] = [];

  if (input.bureauScenario === "NO_RECORD") {
    reasons.push({
      code: ReasonCode.NO_CREDIT_HISTORY,
      weight: 0.15,
      direction: "neutral",
    });
  } else if (input.bureauScenario === "THIN_FILE") {
    reasons.push({
      code: ReasonCode.THIN_FILE,
      weight: 0.15,
      direction: "neutral",
    });
  }

  if (input.highUtilisation) {
    reasons.push({
      code: ReasonCode.HIGH_UTILISATION,
      weight: 0.2,
      direction: "negative",
    });
  }

  if (input.manyEnquiries) {
    reasons.push({
      code: ReasonCode.MANY_ENQUIRIES,
      weight: 0.15,
      direction: "negative",
    });
  }

  if (rawScores.income_stability < 55) {
    reasons.push({
      code: ReasonCode.LOW_INCOME_STABILITY,
      weight: weightByFactor.get("income_stability") ?? 0.3,
      direction: "negative",
    });
  }

  if (rawScores.inflow_outflow_ratio < 35) {
    reasons.push({
      code: ReasonCode.HIGH_OUTFLOW_RATIO,
      weight: weightByFactor.get("inflow_outflow_ratio") ?? 0.25,
      direction: "negative",
    });
  }

  if (rawScores.savings_regularity < 65) {
    reasons.push({
      code: ReasonCode.IRREGULAR_SAVINGS,
      weight: weightByFactor.get("savings_regularity") ?? 0.2,
      direction: "negative",
    });
  }

  if (billAvailable && rawScores.bill_consistency < 70) {
    reasons.push({
      code: ReasonCode.MISSED_BILL_PAYMENTS,
      weight: weightByFactor.get("bill_consistency") ?? 0.15,
      direction: "negative",
    });
  }

  if (rawScores.txn_diversity < 40) {
    reasons.push({
      code: ReasonCode.LOW_TXN_DIVERSITY,
      weight: weightByFactor.get("txn_diversity") ?? 0.1,
      direction: "negative",
    });
  }

  reasons.sort((a, b) => {
    if (b.weight !== a.weight) return b.weight - a.weight;
    return a.code.localeCompare(b.code);
  });

  return {
    ...(input.id ? { id: input.id } : {}),
    userId: input.userId,
    personaRef: input.personaRef,
    score,
    band,
    reasons,
    subScores,
    dataSufficient: true,
    sourcesUsed: dataSourcesUsed,
    degraded: partialSources,
    monthsAnalyzed,
    bureauScenario: input.bureauScenario,
    builtAt,
    synthetic: true,
  };
}

export function buildProfileFromPersona(
  userId: string,
  personaRef: string,
  sourcesConsented: ConsentScope[],
  options?: { builtAt?: string; id?: string }
): CashflowProfile {
  const persona = getPersonaByRef(personaRef);
  if (!persona) {
    throw new Error(`Unknown personaRef: ${personaRef}`);
  }

  return computeCashflowProfile({
    id: options?.id,
    userId,
    personaRef: persona.ref,
    sourcesConsented,
    upiMonthly: persona.upiMonthly,
    ledgerMonthly: persona.ledgerMonthly,
    billPayments: persona.billPayments,
    bureauScenario: persona.bureauScenario,
    highUtilisation: persona.highUtilisation,
    manyEnquiries: persona.manyEnquiries,
    builtAt: options?.builtAt,
  });
}
