"use client";

import React, { memo, useDeferredValue, useMemo, useState } from "react";
import { CheckCircle2, Compass, ExternalLink, Search, ShieldAlert, X, XCircle } from "lucide-react";
import { useFocusTrap } from "@/lib/a11y/useFocusTrap";
import { getRedesignCopy } from "@/lib/i18n/redesign";
import { useBorrower } from "@/components/dashboard/BorrowerContext";

interface SchemeCatalogItem {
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
}

const SCHEME_CATALOG: readonly SchemeCatalogItem[] = [
  {
    id: "pm-svanidhi",
    category: "vendor",
    occupation: "Street Vendor",
    purpose: "Working Capital",
    title: "PM SVANidhi-Style Working Capital",
    summary: "Starter collateral-free micro-credit for street vendors with digital UPI receipts.",
    beneficiaries: "Urban & semi-urban street vendors and hawkers.",
    eligibilityCriteria: ["3+ months digital UPI receipts", "Active vending certificate or ULB LoR"],
    requiredInfo: "Vending certificate / LoR + 3+ months UPI summary",
    process: "Assessed via Cash-Flow Readiness -> Human Officer Referral",
    officialPortal: "https://pmsvanidhi.mohua.gov.in",
  },
  {
    id: "mudra-shishu",
    category: "business",
    occupation: "Small Business / Gig",
    purpose: "Equipment & Inventory",
    title: "Mudra-Style Micro-Enterprise Loan (Shishu)",
    summary: "Small business working capital for tailors, kirana shops, and gig riders.",
    beneficiaries: "Non-farm micro-enterprises, artisans, and gig workers.",
    eligibilityCriteria: ["Consistent monthly business receipts", "On-time utility bill track record"],
    requiredInfo: "Business ledger + utility bill regularity",
    process: "Consented Cash-Flow Profile -> Bank SME Officer Review",
    officialPortal: "https://www.mudra.org.in",
  },
  {
    id: "shg-linkage",
    category: "shg",
    occupation: "SHG Member",
    purpose: "Group Livelihood",
    title: "SHG-Linked Group Financial Assistance",
    summary: "Self-Help Group bank linkage support for women micro-entrepreneurs.",
    beneficiaries: "Registered Self-Help Group members (NRLM / Odisha Mission Shakti).",
    eligibilityCriteria: ["Active SHG savings history", "Positive monthly net savings"],
    requiredInfo: "SHG group ledger + positive monthly net savings",
    process: "SHG record match -> Officer approval",
    officialPortal: "https://nrlm.gov.in",
  },
  {
    id: "kcc-farmer",
    category: "farmer",
    occupation: "Farmer",
    purpose: "Seasonal Crop Input",
    title: "Smallholder Farmer Seasonal Credit",
    summary: "Seasonal input credit factoring harvest inflow cycles rather than flat monthly salary.",
    beneficiaries: "Small and marginal farmers and tenant cultivators.",
    eligibilityCriteria: ["Seasonal harvest inflow record", "Crop/land cultivation declaration"],
    requiredInfo: "12-month seasonal inflow pattern + land/crop record",
    process: "Seasonal Cash-Flow Review -> Rural Bank Officer",
    officialPortal: "https://pmkisan.gov.in",
  },
];

const SchemeCatalogCard = memo(function SchemeCatalogCard({
  item,
  requiredDocsLabel,
  onSelect,
}: {
  item: SchemeCatalogItem;
  requiredDocsLabel: string;
  onSelect: (item: SchemeCatalogItem) => void;
}) {
  return (
    <article className="flex flex-col justify-between space-y-3 rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm dark:border-sky-300/20 [content-visibility:auto] [contain-intrinsic-size:auto_180px]">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-base font-extrabold text-brand-heading">
            <Compass className="h-5 w-5 shrink-0 text-status-warning" />
            {item.title}
          </h3>
          <span className="rounded bg-brand-cream px-2 py-0.5 text-[11px] font-bold text-brand-heading">
            {item.occupation}
          </span>
        </div>
        <p className="text-sm text-brand-ink">{item.summary}</p>
        <p className="text-xs text-brand-ink-muted">
          <strong>{requiredDocsLabel}:</strong> {item.requiredInfo}
        </p>
      </div>
      <button
        type="button"
        onClick={() => onSelect(item)}
        className="min-h-[40px] rounded-control border border-brand-blue/25 bg-brand-cream px-4 py-2 text-xs font-extrabold text-brand-heading transition-colors hover:bg-brand-muted dark:border-sky-300/25"
      >
        View Scheme Details
      </button>
    </article>
  );
});

export default function SchemesPage() {
  const { lang, schemes, casesLoading } = useBorrower();
  const copy = getRedesignCopy(lang).dashboard.schemes;
  const [filter, setFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [selectedScheme, setSelectedScheme] = useState<SchemeCatalogItem | null>(null);
  const schemeDialogRef = useFocusTrap<HTMLDivElement>({
    active: Boolean(selectedScheme),
    onEscape: () => setSelectedScheme(null),
  });

  const filteredCatalog = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return SCHEME_CATALOG.filter((s) => {
      if (filter !== "all" && s.category !== filter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.occupation.toLowerCase().includes(q) ||
        s.purpose.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q)
      );
    });
  }, [filter, deferredSearch]);

  return (
    <div className="space-y-6">
      <section className="space-y-4 rounded-card border border-brand-blue/15 bg-brand-surface p-6 shadow-sm dark:border-sky-300/20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black text-brand-heading">{copy.heading}</h1>
            <p className="mt-1 text-sm text-brand-ink-muted">{copy.subtitle}</p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search scheme, occupation..."
              aria-label="Search schemes"
              className="min-h-touch w-full rounded-control border border-brand-blue/25 bg-brand-surface py-2 pl-9 pr-3 text-sm font-semibold text-brand-ink dark:border-sky-300/25"
            />
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-control bg-brand-saffron-light p-3 text-xs font-bold text-brand-ink">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-status-warning" />
          <span>{copy.disclaimer}</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: "all", label: copy.allCategories },
            { id: "vendor", label: "PM SVANidhi-Style" },
            { id: "business", label: "Mudra / Small Business" },
            { id: "shg", label: "SHG-Linked" },
            { id: "farmer", label: "Farmer Assistance" },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilter(cat.id)}
              className={`min-h-[40px] rounded-control px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                filter === cat.id
                  ? "bg-brand-blue text-white"
                  : "border border-brand-blue/20 bg-brand-cream text-brand-heading hover:bg-brand-muted dark:border-sky-300/25"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </section>

      {schemes.length > 0 && (
        <section className="rounded-card border-2 border-brand-blue/20 bg-brand-surface p-6 shadow-sm dark:border-sky-300/25">
          <h2 className="text-lg font-extrabold text-brand-heading">
            Live Connector Eligibility Matches (Synthetic)
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {schemes.map((s) => (
              <div key={s.id} className="space-y-2 rounded-control border border-brand-blue/15 bg-brand-cream p-4 dark:border-sky-300/20">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-extrabold text-brand-heading">{s.name}</p>
                  <span
                    className={`rounded px-2.5 py-0.5 text-xs font-extrabold ${
                      s.eligible
                        ? "bg-status-success-bg text-status-success"
                        : "bg-status-warning-bg text-status-warning"
                    }`}
                  >
                    {s.mayBeEligibleLabel}
                  </span>
                </div>
                {s.criteriaMet.length > 0 && (
                  <p className="flex items-start gap-1.5 text-xs text-status-success font-semibold">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      <strong>{copy.eligibilityCriteria}:</strong> {s.criteriaMet.join(", ")}
                    </span>
                  </p>
                )}
                {s.criteriaMissing.length > 0 && (
                  <p className="flex items-start gap-1.5 text-xs text-status-danger font-semibold">
                    <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      <strong>{copy.missingCriteria}:</strong> {s.criteriaMissing.join(", ")}
                    </span>
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {casesLoading && (
        <div className="rounded-card border border-brand-blue/15 bg-brand-surface p-4 text-sm font-semibold text-brand-heading dark:border-sky-300/20">
          Syncing your personalized scheme matches from Firestore...
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filteredCatalog.length === 0 ? (
          <div className="col-span-full rounded-card border border-brand-blue/15 bg-brand-surface p-6 text-center text-sm text-brand-ink-muted dark:border-sky-300/20">
            <p className="font-bold text-brand-heading">No matching schemes found.</p>
            <p className="mt-1">Try clearing the search query or selecting All categories.</p>
          </div>
        ) : (
          filteredCatalog.map((item) => (
            <SchemeCatalogCard
              key={item.id}
              item={item}
              requiredDocsLabel={copy.requiredDocs}
              onSelect={setSelectedScheme}
            />
          ))
        )}
      </div>

      {/* Scheme Details Modal */}
      {selectedScheme && (
        <div
          ref={schemeDialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="scheme-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
        >
          <div className="w-full max-w-lg space-y-3 rounded-card border border-brand-blue/15 bg-brand-surface p-6 shadow-2xl dark:border-sky-300/25">
            <div className="flex items-start justify-between gap-3 border-b border-brand-blue/10 pb-3 dark:border-sky-300/15">
              <div>
                <h2 id="scheme-dialog-title" className="text-lg font-black text-brand-heading">{selectedScheme.title}</h2>
                <p className="text-xs font-semibold text-status-warning">
                  {selectedScheme.occupation} · {selectedScheme.purpose}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedScheme(null)} aria-label="Close details">
                <X className="h-5 w-5 text-brand-ink-muted" />
              </button>
            </div>
            <p className="text-sm text-brand-ink">{selectedScheme.summary}</p>
            <div className="rounded-control bg-brand-cream p-3 text-xs space-y-1.5">
              <p><strong>Intended Beneficiaries:</strong> {selectedScheme.beneficiaries}</p>
              <p><strong>Criteria (Scheme Rules):</strong> {selectedScheme.eligibilityCriteria.join("; ")}</p>
              <p><strong>Documents Typically Needed:</strong> {selectedScheme.requiredInfo}</p>
              <p><strong>Process:</strong> {selectedScheme.process}</p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <a
                href={selectedScheme.officialPortal}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-brand-heading underline"
              >
                Official Government Reference
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setSelectedScheme(null)}
                className="min-h-touch rounded-control bg-brand-blue px-4 py-2 text-xs font-extrabold text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
