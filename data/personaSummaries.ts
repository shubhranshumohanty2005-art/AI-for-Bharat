import type { BureauScenario } from "@/lib/contracts";

export interface PersonaSummary {
  ref: string;
  name: string;
  occupation: string;
  location: string;
  monthsInActivity: number;
  requestedLoanAmountInr: number;
  bureauScenario: BureauScenario;
}

export const PERSONA_SUMMARIES: readonly PersonaSummary[] = [
  {
    ref: "gig-rider",
    name: "Ramesh Nayak (Synthetic)",
    occupation: "Gig Delivery Rider",
    location: "Bhubaneswar, Odisha",
    monthsInActivity: 9,
    requestedLoanAmountInr: 25000,
    bureauScenario: "NO_RECORD",
  },
  {
    ref: "veg-vendor",
    name: "Lakshmi Devi (Synthetic)",
    occupation: "Street Vegetable Vendor",
    location: "Cuttack, Odisha",
    monthsInActivity: 8,
    requestedLoanAmountInr: 15000,
    bureauScenario: "THIN_FILE",
  },
  {
    ref: "shg-member",
    name: "Sunita Swain (Synthetic)",
    occupation: "SHG Micro-Artisan & Food Producer",
    location: "Puri, Odisha",
    monthsInActivity: 10,
    requestedLoanAmountInr: 35000,
    bureauScenario: "NO_RECORD",
  },
  {
    ref: "college-student",
    name: "Arjun Verma (Synthetic)",
    occupation: "College Student (Part-Time Tutor)",
    location: "Jaipur, Rajasthan",
    monthsInActivity: 6,
    requestedLoanAmountInr: 10000,
    bureauScenario: "THIN_FILE",
  },
  {
    ref: "small-farmer",
    name: "Harish Chandra Patel (Synthetic)",
    occupation: "Smallholder Seasonal Farmer",
    location: "Sambalpur, Odisha",
    monthsInActivity: 12,
    requestedLoanAmountInr: 40000,
    bureauScenario: "NO_RECORD",
  },
  {
    ref: "tailor-shopkeeper",
    name: "Imran Ansari (Synthetic)",
    occupation: "Tailor & Small Garment Shopkeeper",
    location: "Lucknow, Uttar Pradesh",
    monthsInActivity: 9,
    requestedLoanAmountInr: 50000,
    bureauScenario: "LOW_SCORE",
  },
  {
    ref: "domestic-worker",
    name: "Kavita Behera (Synthetic)",
    occupation: "Domestic Worker",
    location: "Rourkela, Odisha",
    monthsInActivity: 8,
    requestedLoanAmountInr: 12000,
    bureauScenario: "NO_RECORD",
  },
  {
    ref: "inconsistent-data",
    name: "Short-Tenure Drill Applicant (Synthetic)",
    occupation: "Unverified Micro-Trader",
    location: "Patna, Bihar",
    monthsInActivity: 2,
    requestedLoanAmountInr: 30000,
    bureauScenario: "NO_RECORD",
  },
] as const;
