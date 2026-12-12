import { unstable_cache } from "next/cache";
import { NextResponse } from "next/server";
import { PERSONAS } from "@/data/personas";
import { createRouteTimer } from "@/lib/auth/session";

export const runtime = "nodejs";
export const preferredRegion = "bom1";

export interface PublicSchemeItem {
  id: string;
  category: "vendor" | "business" | "shg" | "farmer";
  occupation: string;
  purpose: string;
  title: string;
  summary: string;
  beneficiaries: string;
  eligibilityCriteria: string[];
  requiredInfo: string;
  process: string;
  officialPortal: string;
  synthetic: true;
}

export interface PublicPersonaMeta {
  ref: string;
  occupation: string;
  category: string;
  location: string;
  monthsInActivity: number;
  synthetic: true;
}

const PUBLIC_SCHEMES_CATALOG: readonly PublicSchemeItem[] = [
  {
    id: "pm-svanidhi",
    category: "vendor",
    occupation: "Street Vendor",
    purpose: "Working Capital",
    title: "PM SVANidhi-Style Working Capital",
    summary:
      "Starter collateral-free micro-credit for street vendors with digital UPI receipts.",
    beneficiaries: "Urban & semi-urban street vendors and hawkers.",
    eligibilityCriteria: [
      "3+ months digital UPI receipts",
      "Active vending certificate or ULB LoR",
    ],
    requiredInfo: "Vending certificate / LoR + 3+ months UPI summary",
    process: "Assessed via Cash-Flow Readiness -> Human Officer Referral",
    officialPortal: "https://pmsvanidhi.mohua.gov.in",
    synthetic: true,
  },
  {
    id: "mudra-shishu",
    category: "business",
    occupation: "Small Business / Gig",
    purpose: "Equipment & Inventory",
    title: "Mudra-Style Micro-Enterprise Loan (Shishu)",
    summary:
      "Small business working capital for tailors, kirana shops, and gig riders.",
    beneficiaries: "Non-farm micro-enterprises, artisans, and gig workers.",
    eligibilityCriteria: [
      "Consistent monthly business receipts",
      "On-time utility bill track record",
    ],
    requiredInfo: "Business ledger + utility bill regularity",
    process: "Consented Cash-Flow Profile -> Bank SME Officer Review",
    officialPortal: "https://www.mudra.org.in",
    synthetic: true,
  },
  {
    id: "shg-linkage",
    category: "shg",
    occupation: "SHG Member",
    purpose: "Group Livelihood",
    title: "SHG-Linked Group Financial Assistance",
    summary:
      "Self-Help Group bank linkage support for women micro-entrepreneurs.",
    beneficiaries:
      "Registered Self-Help Group members (NRLM / Odisha Mission Shakti).",
    eligibilityCriteria: [
      "Active SHG savings history",
      "Positive monthly net savings",
    ],
    requiredInfo: "SHG group ledger + positive monthly net savings",
    process: "SHG record match -> Officer approval",
    officialPortal: "https://nrlm.gov.in",
    synthetic: true,
  },
  {
    id: "kcc-farmer",
    category: "farmer",
    occupation: "Farmer",
    purpose: "Seasonal Crop Input",
    title: "Smallholder Farmer Seasonal Credit",
    summary:
      "Seasonal input credit factoring harvest inflow cycles rather than flat monthly salary.",
    beneficiaries:
      "Small and marginal farmers and tenant cultivators.",
    eligibilityCriteria: [
      "Seasonal harvest inflow record",
      "Crop/land cultivation declaration",
    ],
    requiredInfo: "12-month seasonal inflow pattern + land/crop record",
    process: "Seasonal Cash-Flow Review -> Rural Bank Officer",
    officialPortal: "https://pmkisan.gov.in",
    synthetic: true,
  },
];

function buildSchemesPayload() {
  const personas: PublicPersonaMeta[] = PERSONAS.map((p) => ({
    ref: p.ref,
    occupation: p.occupation,
    category: p.category,
    location: p.location,
    monthsInActivity: p.monthsInActivity,
    synthetic: true,
  }));

  return {
    schemes: PUBLIC_SCHEMES_CATALOG,
    personas,
    synthetic: true as const,
  };
}

const getCachedSchemesPayload = unstable_cache(
  async () => buildSchemesPayload(),
  ["creditsetu-public-schemes-catalog-v1"],
  { revalidate: 300, tags: ["schemes-catalog"] }
);

export async function GET() {
  const timer = createRouteTimer();
  const payload = await timer.measure("cache", async () => {
    try {
      return await getCachedSchemesPayload();
    } catch {
      // Fallback when invoked outside Next.js incremental cache runtime (e.g. Vitest)
      return buildSchemesPayload();
    }
  });

  return timer.apply(
    NextResponse.json(payload, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    })
  );
}
