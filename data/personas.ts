import type { BureauScenario } from "@/lib/contracts";

export interface MonthlyCashflow {
  month: string; // YYYY-MM
  inflow: number;
  outflow: number;
  counterparties: string[];
  categories: string[];
}

export interface LedgerEntry {
  id: string;
  month: string; // YYYY-MM
  type: "inflow" | "outflow";
  amount: number;
  category: string;
  note: string;
}

export interface BillPaymentSummary {
  totalBills: number;
  onTimeBills: number;
  categories: string[];
}

export type PersonaCategory =
  | "gig_worker"
  | "street_vendor"
  | "shg_member"
  | "student"
  | "agriculture"
  | "micro_enterprise"
  | "domestic_worker"
  | "unverified";

export interface PersonaFixture {
  ref: string;
  name: string;
  occupation: string;
  location: string;
  category: PersonaCategory;
  isShgMember: boolean;
  monthsInActivity: number;
  requestedLoanAmountInr: number;
  upiMonthly: MonthlyCashflow[];
  ledgerMonthly: MonthlyCashflow[];
  ledgerEntries: LedgerEntry[];
  billPayments: BillPaymentSummary;
  bureauScenario: BureauScenario;
  highUtilisation: boolean;
  manyEnquiries: boolean;
  contradictionNote?: string;
  synthetic: true;
}

function buildLedgerEntriesFromMonthly(
  ref: string,
  ledgerMonthly: MonthlyCashflow[]
): LedgerEntry[] {
  const entries: LedgerEntry[] = [];
  for (const row of ledgerMonthly) {
    const primaryCat = row.categories[0] ?? "business_receipt";
    const secondaryCat = row.categories[1] ?? "operating_expense";
    entries.push({
      id: `${ref}-${row.month}-in`,
      month: row.month,
      type: "inflow",
      amount: row.inflow,
      category: primaryCat,
      note: `Synthetic monthly ${primaryCat} receipts (${row.month})`,
    });
    entries.push({
      id: `${ref}-${row.month}-out`,
      month: row.month,
      type: "outflow",
      amount: row.outflow,
      category: secondaryCat,
      note: `Synthetic monthly ${secondaryCat} expenses (${row.month})`,
    });
  }
  return entries;
}

const GIG_COUNTERPARTIES = [
  "swiggy-payout",
  "zomato-payout",
  "zepto-payout",
  "hpcl-fuel",
  "iocl-fuel",
  "bescom-power",
  "jio-prepaid",
  "airtel-data",
  "dmart-grocery",
  "reliance-fresh",
  "apollo-pharmacy",
  "tvs-service",
  "amul-dairy",
  "phonepe-merchant",
  "sbi-rd",
  "lic-micro",
  "irctc-rail",
  "local-tiffin",
];
const GIG_CATEGORIES = [
  "gig_payout",
  "fuel",
  "utilities",
  "groceries",
  "savings",
  "maintenance",
];

const gigUpiMonthly: MonthlyCashflow[] = [
  { month: "2025-07", inflow: 24500, outflow: 15200, counterparties: GIG_COUNTERPARTIES.slice(0, 12), categories: GIG_CATEGORIES },
  { month: "2025-08", inflow: 25200, outflow: 15800, counterparties: GIG_COUNTERPARTIES.slice(0, 14), categories: GIG_CATEGORIES },
  { month: "2025-09", inflow: 24800, outflow: 15400, counterparties: GIG_COUNTERPARTIES.slice(2, 15), categories: GIG_CATEGORIES },
  { month: "2025-10", inflow: 26100, outflow: 16100, counterparties: GIG_COUNTERPARTIES.slice(0, 16), categories: GIG_CATEGORIES },
  { month: "2025-11", inflow: 25500, outflow: 15700, counterparties: GIG_COUNTERPARTIES.slice(1, 17), categories: GIG_CATEGORIES },
  { month: "2025-12", inflow: 26800, outflow: 16300, counterparties: GIG_COUNTERPARTIES.slice(0, 18), categories: GIG_CATEGORIES },
  { month: "2026-01", inflow: 25900, outflow: 15900, counterparties: GIG_COUNTERPARTIES.slice(0, 15), categories: GIG_CATEGORIES },
  { month: "2026-02", inflow: 26200, outflow: 16000, counterparties: GIG_COUNTERPARTIES.slice(2, 18), categories: GIG_CATEGORIES },
  { month: "2026-03", inflow: 26500, outflow: 16200, counterparties: GIG_COUNTERPARTIES.slice(0, 16), categories: GIG_CATEGORIES },
];

const gigLedgerMonthly: MonthlyCashflow[] = gigUpiMonthly.map((m) => ({
  ...m,
  inflow: m.inflow + 400,
  outflow: m.outflow + 200,
}));

const VEG_COUNTERPARTIES = [
  "mandi-commission-1",
  "mandi-commission-2",
  "retail-qr-pool",
  "tpcodl-power",
  "bsnl-mobile",
  "ice-supplier",
  "transport-auto",
  "kirana-supplies",
];
const VEG_CATEGORIES = ["mandi_wholesale", "retail_customer", "utilities"];

const vegUpiMonthly: MonthlyCashflow[] = [
  { month: "2025-08", inflow: 19000, outflow: 15800, counterparties: VEG_COUNTERPARTIES.slice(0, 6), categories: VEG_CATEGORIES },
  { month: "2025-09", inflow: 12500, outflow: 13200, counterparties: VEG_COUNTERPARTIES.slice(0, 5), categories: VEG_CATEGORIES },
  { month: "2025-10", inflow: 24000, outflow: 19500, counterparties: VEG_COUNTERPARTIES.slice(0, 8), categories: VEG_CATEGORIES },
  { month: "2025-11", inflow: 27000, outflow: 21800, counterparties: VEG_COUNTERPARTIES.slice(0, 8), categories: VEG_CATEGORIES },
  { month: "2025-12", inflow: 13000, outflow: 13800, counterparties: VEG_COUNTERPARTIES.slice(1, 6), categories: VEG_CATEGORIES },
  { month: "2026-01", inflow: 11500, outflow: 12400, counterparties: VEG_COUNTERPARTIES.slice(0, 5), categories: VEG_CATEGORIES },
  { month: "2026-02", inflow: 22500, outflow: 18900, counterparties: VEG_COUNTERPARTIES.slice(0, 7), categories: VEG_CATEGORIES },
  { month: "2026-03", inflow: 17500, outflow: 18000, counterparties: VEG_COUNTERPARTIES.slice(0, 7), categories: VEG_CATEGORIES },
];

const vegLedgerMonthly: MonthlyCashflow[] = vegUpiMonthly.map((m) => ({
  ...m,
  inflow: m.inflow,
  outflow: m.outflow,
}));

const SHG_COUNTERPARTIES = [
  "ma-tarini-shg",
  "ormas-craft-buyer",
  "block-haat-stall",
  "local-grocer-supply",
  "tpnodl-power",
  "jio-recharge",
  "post-office-rd",
  "cooperative-dairy",
  "packaging-vendor",
  "school-uniform-order",
];
const SHG_CATEGORIES = ["shg_pool", "raw_material", "utilities", "savings"];

const shgUpiMonthly: MonthlyCashflow[] = [
  { month: "2025-06", inflow: 14000, outflow: 9800, counterparties: SHG_COUNTERPARTIES.slice(0, 7), categories: SHG_CATEGORIES },
  { month: "2025-07", inflow: 14800, outflow: 10200, counterparties: SHG_COUNTERPARTIES.slice(0, 8), categories: SHG_CATEGORIES },
  { month: "2025-08", inflow: 14200, outflow: 9900, counterparties: SHG_COUNTERPARTIES.slice(0, 8), categories: SHG_CATEGORIES },
  { month: "2025-09", inflow: 15100, outflow: 10500, counterparties: SHG_COUNTERPARTIES.slice(1, 9), categories: SHG_CATEGORIES },
  { month: "2025-10", inflow: 14600, outflow: 10100, counterparties: SHG_COUNTERPARTIES.slice(0, 10), categories: SHG_CATEGORIES },
  { month: "2025-11", inflow: 15500, outflow: 10800, counterparties: SHG_COUNTERPARTIES.slice(0, 10), categories: SHG_CATEGORIES },
  { month: "2025-12", inflow: 14900, outflow: 10400, counterparties: SHG_COUNTERPARTIES.slice(0, 9), categories: SHG_CATEGORIES },
  { month: "2026-01", inflow: 15200, outflow: 10600, counterparties: SHG_COUNTERPARTIES.slice(0, 9), categories: SHG_CATEGORIES },
  { month: "2026-02", inflow: 15000, outflow: 10300, counterparties: SHG_COUNTERPARTIES.slice(1, 10), categories: SHG_CATEGORIES },
  { month: "2026-03", inflow: 15700, outflow: 10900, counterparties: SHG_COUNTERPARTIES.slice(0, 10), categories: SHG_CATEGORIES },
];

const shgLedgerMonthly: MonthlyCashflow[] = shgUpiMonthly.map((m) => ({
  ...m,
  inflow: m.inflow + 200,
  outflow: m.outflow + 100,
}));

const STUDENT_COUNTERPARTIES = [
  "family-transfer",
  "campus-canteen",
  "jio-student-pack",
  "zomato-orders",
];
const STUDENT_CATEGORIES = ["food_delivery", "telecom"];

const studentUpiMonthly: MonthlyCashflow[] = [
  { month: "2025-10", inflow: 4500, outflow: 4800, counterparties: STUDENT_COUNTERPARTIES.slice(0, 3), categories: STUDENT_CATEGORIES },
  { month: "2025-11", inflow: 11000, outflow: 10800, counterparties: STUDENT_COUNTERPARTIES, categories: STUDENT_CATEGORIES },
  { month: "2025-12", inflow: 3000, outflow: 3600, counterparties: STUDENT_COUNTERPARTIES.slice(0, 3), categories: STUDENT_CATEGORIES },
  { month: "2026-01", inflow: 8500, outflow: 8900, counterparties: STUDENT_COUNTERPARTIES, categories: STUDENT_CATEGORIES },
  { month: "2026-02", inflow: 2500, outflow: 3200, counterparties: STUDENT_COUNTERPARTIES.slice(0, 2), categories: STUDENT_CATEGORIES },
  { month: "2026-03", inflow: 6500, outflow: 6700, counterparties: STUDENT_COUNTERPARTIES, categories: STUDENT_CATEGORIES },
];

const studentLedgerMonthly: MonthlyCashflow[] = studentUpiMonthly.map((m) => ({ ...m }));

const FARMER_COUNTERPARTIES = [
  "pacs-mandi-sale",
  "iffco-fertilizer",
  "seed-coop-store",
  "diesel-pump",
  "gridco-agri-bill",
  "local-dairy-coop",
  "tractor-rental",
];
const FARMER_CATEGORIES = ["mandi_crop_sale", "agri_inputs", "utilities"];

const farmerUpiMonthly: MonthlyCashflow[] = [
  { month: "2025-04", inflow: 28000, outflow: 14000, counterparties: FARMER_COUNTERPARTIES, categories: FARMER_CATEGORIES },
  { month: "2025-05", inflow: 11000, outflow: 10500, counterparties: FARMER_COUNTERPARTIES.slice(0, 5), categories: FARMER_CATEGORIES },
  { month: "2025-06", inflow: 7500, outflow: 9500, counterparties: FARMER_COUNTERPARTIES.slice(1, 6), categories: FARMER_CATEGORIES },
  { month: "2025-07", inflow: 6500, outflow: 9000, counterparties: FARMER_COUNTERPARTIES.slice(1, 6), categories: FARMER_CATEGORIES },
  { month: "2025-08", inflow: 8000, outflow: 10200, counterparties: FARMER_COUNTERPARTIES.slice(1, 6), categories: FARMER_CATEGORIES },
  { month: "2025-09", inflow: 12000, outflow: 11000, counterparties: FARMER_COUNTERPARTIES.slice(0, 6), categories: FARMER_CATEGORIES },
  { month: "2025-10", inflow: 31000, outflow: 15000, counterparties: FARMER_COUNTERPARTIES, categories: FARMER_CATEGORIES },
  { month: "2025-11", inflow: 26000, outflow: 13500, counterparties: FARMER_COUNTERPARTIES, categories: FARMER_CATEGORIES },
  { month: "2025-12", inflow: 10500, outflow: 11000, counterparties: FARMER_COUNTERPARTIES.slice(0, 5), categories: FARMER_CATEGORIES },
  { month: "2026-01", inflow: 8500, outflow: 10000, counterparties: FARMER_COUNTERPARTIES.slice(1, 5), categories: FARMER_CATEGORIES },
  { month: "2026-02", inflow: 9000, outflow: 10500, counterparties: FARMER_COUNTERPARTIES.slice(1, 6), categories: FARMER_CATEGORIES },
  { month: "2026-03", inflow: 29000, outflow: 14500, counterparties: FARMER_COUNTERPARTIES, categories: FARMER_CATEGORIES },
];

const farmerLedgerMonthly: MonthlyCashflow[] = farmerUpiMonthly.map((m) => ({ ...m }));

const TAILOR_COUNTERPARTIES = [
  "fabric-wholesale",
  "shop-landlord",
  "power-utility",
  "sewing-parts",
  "walkin-upi",
  "nbfc-emi-debit",
];
const TAILOR_CATEGORIES = ["tailoring_sales", "inventory_rent", "utilities"];

const tailorUpiMonthly: MonthlyCashflow[] = [
  { month: "2025-07", inflow: 22000, outflow: 21500, counterparties: TAILOR_COUNTERPARTIES, categories: TAILOR_CATEGORIES },
  { month: "2025-08", inflow: 14000, outflow: 16200, counterparties: TAILOR_COUNTERPARTIES.slice(0, 5), categories: TAILOR_CATEGORIES },
  { month: "2025-09", inflow: 26000, outflow: 26400, counterparties: TAILOR_COUNTERPARTIES, categories: TAILOR_CATEGORIES },
  { month: "2025-10", inflow: 13500, outflow: 15800, counterparties: TAILOR_COUNTERPARTIES.slice(0, 5), categories: TAILOR_CATEGORIES },
  { month: "2025-11", inflow: 28000, outflow: 26800, counterparties: TAILOR_COUNTERPARTIES, categories: TAILOR_CATEGORIES },
  { month: "2025-12", inflow: 15000, outflow: 16500, counterparties: TAILOR_COUNTERPARTIES.slice(1, 6), categories: TAILOR_CATEGORIES },
  { month: "2026-01", inflow: 21000, outflow: 21400, counterparties: TAILOR_COUNTERPARTIES, categories: TAILOR_CATEGORIES },
  { month: "2026-02", inflow: 14500, outflow: 16000, counterparties: TAILOR_COUNTERPARTIES.slice(0, 5), categories: TAILOR_CATEGORIES },
  { month: "2026-03", inflow: 24000, outflow: 23200, counterparties: TAILOR_COUNTERPARTIES, categories: TAILOR_CATEGORIES },
];

const tailorLedgerMonthly: MonthlyCashflow[] = tailorUpiMonthly.map((m) => ({ ...m }));

const DOMESTIC_COUNTERPARTIES = [
  "employer-household-a",
  "employer-household-b",
  "neighborhood-kirana",
];
const DOMESTIC_CATEGORIES = ["household_salary", "groceries"];

const domesticUpiMonthly: MonthlyCashflow[] = [
  { month: "2025-08", inflow: 10000, outflow: 8200, counterparties: DOMESTIC_COUNTERPARTIES, categories: DOMESTIC_CATEGORIES },
  { month: "2025-09", inflow: 10200, outflow: 8400, counterparties: DOMESTIC_COUNTERPARTIES, categories: DOMESTIC_CATEGORIES },
  { month: "2025-10", inflow: 10000, outflow: 8100, counterparties: DOMESTIC_COUNTERPARTIES, categories: DOMESTIC_CATEGORIES },
  { month: "2025-11", inflow: 10500, outflow: 8500, counterparties: DOMESTIC_COUNTERPARTIES, categories: DOMESTIC_CATEGORIES },
  { month: "2025-12", inflow: 10000, outflow: 8300, counterparties: DOMESTIC_COUNTERPARTIES, categories: DOMESTIC_CATEGORIES },
  { month: "2026-01", inflow: 10300, outflow: 8400, counterparties: DOMESTIC_COUNTERPARTIES, categories: DOMESTIC_CATEGORIES },
  { month: "2026-02", inflow: 10000, outflow: 8200, counterparties: DOMESTIC_COUNTERPARTIES, categories: DOMESTIC_CATEGORIES },
  { month: "2026-03", inflow: 10400, outflow: 8500, counterparties: DOMESTIC_COUNTERPARTIES, categories: DOMESTIC_CATEGORIES },
];

const domesticLedgerMonthly: MonthlyCashflow[] = domesticUpiMonthly.map((m) => ({ ...m }));

const inconsistentUpiMonthly: MonthlyCashflow[] = [
  {
    month: "2026-02",
    inflow: 11000,
    outflow: 14500,
    counterparties: ["unknown-peer-1", "prepaid-recharge"],
    categories: ["misc_transfer", "utilities"],
  },
  {
    month: "2026-03",
    inflow: 12000,
    outflow: 15200,
    counterparties: ["unknown-peer-2", "prepaid-recharge"],
    categories: ["misc_transfer", "utilities"],
  },
];

// Contradictory ledger claims ~4x higher inflow and ~40% lower outflow than UPI
const inconsistentLedgerMonthly: MonthlyCashflow[] = [
  {
    month: "2026-02",
    inflow: 48000,
    outflow: 9000,
    counterparties: ["cash-sales-unverified"],
    categories: ["unverified_cash"],
  },
  {
    month: "2026-03",
    inflow: 52000,
    outflow: 8500,
    counterparties: ["cash-sales-unverified"],
    categories: ["unverified_cash"],
  },
];

export const PERSONAS: readonly PersonaFixture[] = [
  {
    ref: "gig-rider",
    name: "Ramesh Nayak (Synthetic)",
    occupation: "Gig Delivery Rider",
    location: "Bhubaneswar, Odisha",
    category: "gig_worker",
    isShgMember: false,
    monthsInActivity: 9,
    requestedLoanAmountInr: 25000,
    upiMonthly: gigUpiMonthly,
    ledgerMonthly: gigLedgerMonthly,
    ledgerEntries: buildLedgerEntriesFromMonthly("gig-rider", gigLedgerMonthly),
    billPayments: {
      totalBills: 27,
      onTimeBills: 26,
      categories: ["electricity", "mobile_data", "two_wheeler_insurance"],
    },
    bureauScenario: "NO_RECORD",
    highUtilisation: false,
    manyEnquiries: false,
    synthetic: true,
  },
  {
    ref: "veg-vendor",
    name: "Lakshmi Devi (Synthetic)",
    occupation: "Street Vegetable Vendor",
    location: "Cuttack, Odisha",
    category: "street_vendor",
    isShgMember: false,
    monthsInActivity: 8,
    requestedLoanAmountInr: 15000,
    upiMonthly: vegUpiMonthly,
    ledgerMonthly: vegLedgerMonthly,
    ledgerEntries: buildLedgerEntriesFromMonthly("veg-vendor", vegLedgerMonthly),
    billPayments: {
      totalBills: 18,
      onTimeBills: 13,
      categories: ["electricity", "mobile_prepaid"],
    },
    bureauScenario: "THIN_FILE",
    highUtilisation: false,
    manyEnquiries: false,
    synthetic: true,
  },
  {
    ref: "shg-member",
    name: "Sunita Swain (Synthetic)",
    occupation: "SHG Micro-Artisan & Food Producer",
    location: "Puri, Odisha",
    category: "shg_member",
    isShgMember: true,
    monthsInActivity: 10,
    requestedLoanAmountInr: 35000,
    upiMonthly: shgUpiMonthly,
    ledgerMonthly: shgLedgerMonthly,
    ledgerEntries: buildLedgerEntriesFromMonthly("shg-member", shgLedgerMonthly),
    billPayments: {
      totalBills: 20,
      onTimeBills: 19,
      categories: ["electricity", "shg_dues", "mobile_prepaid"],
    },
    bureauScenario: "NO_RECORD",
    highUtilisation: false,
    manyEnquiries: false,
    synthetic: true,
  },
  {
    ref: "college-student",
    name: "Arjun Verma (Synthetic)",
    occupation: "College Student (Part-Time Tutor)",
    location: "Jaipur, Rajasthan",
    category: "student",
    isShgMember: false,
    monthsInActivity: 6,
    requestedLoanAmountInr: 10000,
    upiMonthly: studentUpiMonthly,
    ledgerMonthly: studentLedgerMonthly,
    ledgerEntries: buildLedgerEntriesFromMonthly("college-student", studentLedgerMonthly),
    billPayments: {
      totalBills: 10,
      onTimeBills: 5,
      categories: ["mobile_prepaid", "hostel_wifi"],
    },
    bureauScenario: "THIN_FILE",
    highUtilisation: false,
    manyEnquiries: true,
    synthetic: true,
  },
  {
    ref: "small-farmer",
    name: "Harish Chandra Patel (Synthetic)",
    occupation: "Smallholder Seasonal Farmer",
    location: "Sambalpur, Odisha",
    category: "agriculture",
    isShgMember: false,
    monthsInActivity: 12,
    requestedLoanAmountInr: 40000,
    upiMonthly: farmerUpiMonthly,
    ledgerMonthly: farmerLedgerMonthly,
    ledgerEntries: buildLedgerEntriesFromMonthly("small-farmer", farmerLedgerMonthly),
    billPayments: {
      totalBills: 18,
      onTimeBills: 14,
      categories: ["electricity_agri", "mobile_prepaid"],
    },
    bureauScenario: "NO_RECORD",
    highUtilisation: false,
    manyEnquiries: false,
    synthetic: true,
  },
  {
    ref: "tailor-shopkeeper",
    name: "Imran Ansari (Synthetic)",
    occupation: "Tailor & Small Garment Shopkeeper",
    location: "Lucknow, Uttar Pradesh",
    category: "micro_enterprise",
    isShgMember: false,
    monthsInActivity: 9,
    requestedLoanAmountInr: 50000,
    upiMonthly: tailorUpiMonthly,
    ledgerMonthly: tailorLedgerMonthly,
    ledgerEntries: buildLedgerEntriesFromMonthly("tailor-shopkeeper", tailorLedgerMonthly),
    billPayments: {
      totalBills: 20,
      onTimeBills: 6,
      categories: ["shop_electricity", "broadband", "nbfc_emi"],
    },
    bureauScenario: "LOW_SCORE",
    highUtilisation: true,
    manyEnquiries: true,
    synthetic: true,
  },
  {
    ref: "domestic-worker",
    name: "Kavita Behera (Synthetic)",
    occupation: "Domestic Worker",
    location: "Rourkela, Odisha",
    category: "domestic_worker",
    isShgMember: false,
    monthsInActivity: 8,
    requestedLoanAmountInr: 12000,
    upiMonthly: domesticUpiMonthly,
    ledgerMonthly: domesticLedgerMonthly,
    ledgerEntries: buildLedgerEntriesFromMonthly("domestic-worker", domesticLedgerMonthly),
    billPayments: {
      totalBills: 16,
      onTimeBills: 15,
      categories: ["electricity", "lpg_cylinder", "mobile_prepaid"],
    },
    bureauScenario: "NO_RECORD",
    highUtilisation: false,
    manyEnquiries: false,
    synthetic: true,
  },
  {
    ref: "inconsistent-data",
    name: "Short-Tenure Drill Applicant (Synthetic)",
    occupation: "Unverified Micro-Trader",
    location: "Patna, Bihar",
    category: "unverified",
    isShgMember: false,
    monthsInActivity: 2,
    requestedLoanAmountInr: 30000,
    upiMonthly: inconsistentUpiMonthly,
    ledgerMonthly: inconsistentLedgerMonthly,
    ledgerEntries: buildLedgerEntriesFromMonthly("inconsistent-data", inconsistentLedgerMonthly),
    billPayments: {
      totalBills: 4,
      onTimeBills: 2,
      categories: ["mobile_prepaid"],
    },
    bureauScenario: "NO_RECORD",
    highUtilisation: false,
    manyEnquiries: false,
    contradictionNote:
      "F5 failure drill: fewer than 3 months of history and >3x divergence between UPI inflows and self-reported ledger inflows.",
    synthetic: true,
  },
] as const;

export function getPersonaByRef(ref: string): PersonaFixture | undefined {
  return PERSONAS.find((p) => p.ref === ref);
}
