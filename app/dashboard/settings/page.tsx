"use client";

import React, { useEffect, useState } from "react";
import { LogOut, RefreshCw, Save, UserCheck } from "lucide-react";
import { LANGS, type Lang, type SimulateFailureMode } from "@/lib/contracts";
import { PERSONA_SUMMARIES } from "@/data/personaSummaries";
import { getRedesignCopy } from "@/lib/i18n/redesign";
import { useBorrower } from "@/components/dashboard/BorrowerContext";

export default function SettingsPage() {
  const {
    lang,
    setLang,
    session,
    assistedSession,
    startAssisted,
    endAssisted,
    updateSessionSettings,
    logout,
  } = useBorrower();
  const copy = getRedesignCopy(lang).dashboard.settings;

  const [fullName, setFullName] = useState(session?.fullName ?? "");
  const [helperId, setHelperId] = useState("CSC-OD-104");
  const [centreCode, setCentreCode] = useState("CUTTACK-09");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (session?.fullName) {
      setFullName(session.fullName);
    }
  }, [session?.fullName]);

  if (!session) return null;

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSessionSettings({ fullName: fullName.trim() });
      setSavedMsg("Settings saved.");
      setTimeout(() => setSavedMsg(null), 2000);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-card border border-brand-blue/15 bg-brand-surface p-6 shadow-sm dark:border-sky-300/20">
        <h1 className="text-2xl font-black text-brand-heading">{copy.heading}</h1>
        <form onSubmit={handleSaveProfile} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="set-name" className="block text-sm font-bold text-brand-heading">
              {copy.personalInfo}
            </label>
            <input
              id="set-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 min-h-touch w-full rounded-control border border-brand-blue/25 bg-brand-surface px-3.5 py-2 text-sm font-bold text-brand-ink dark:border-sky-300/25"
            />
          </div>

          <div>
            <label htmlFor="set-lang" className="block text-sm font-bold text-brand-heading">
              Preferred Language
            </label>
            <select
              id="set-lang"
              value={lang}
              onChange={(e) => setLang(e.target.value as Lang)}
              className="mt-1 min-h-touch w-full rounded-control border border-brand-blue/25 bg-brand-surface px-3.5 py-2 text-sm font-bold text-brand-ink dark:border-sky-300/25"
            >
              {LANGS.map((l) => (
                <option key={l} value={l}>
                  {l === "en" ? "English" : l === "hi" ? "हिन्दी (Hindi)" : "ଓଡ଼ିଆ (Odia)"}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="set-persona" className="block text-sm font-bold text-brand-heading">
              {copy.personaSwitch}
            </label>
            <select
              id="set-persona"
              value={session.personaRef}
              onChange={(e) => updateSessionSettings({ personaRef: e.target.value })}
              className="mt-1 min-h-touch w-full rounded-control border border-brand-blue/25 bg-brand-surface px-3.5 py-2 text-sm font-bold text-brand-ink dark:border-sky-300/25"
            >
              {PERSONA_SUMMARIES.map((p) => (
                <option key={p.ref} value={p.ref}>
                  {p.name} — {p.occupation}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="set-sim" className="block text-sm font-bold text-brand-heading">
              {copy.devFailSim}
            </label>
            <select
              id="set-sim"
              value={session.simulateMode}
              onChange={(e) =>
                updateSessionSettings({ simulateMode: e.target.value as SimulateFailureMode })
              }
              className="mt-1 min-h-touch w-full rounded-control border border-brand-blue/25 bg-brand-surface px-3.5 py-2 text-sm font-bold text-brand-ink dark:border-sky-300/25"
            >
              <option value="none">none (Groq primary)</option>
              <option value="groq_fail">groq_fail (Fallback to NVIDIA NIM)</option>
              <option value="nvidia_fail">nvidia_fail</option>
              <option value="both_fail">both_fail (Deterministic Template)</option>
            </select>
          </div>

          <div className="sm:col-span-2 flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={session.notificationsEnabled}
                onChange={(e) => updateSessionSettings({ notificationsEnabled: e.target.checked })}
                className="h-5 w-5 accent-brand-blue"
              />
              {copy.notifications}
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={session.highContrastText}
                onChange={(e) => updateSessionSettings({ highContrastText: e.target.checked })}
                className="h-5 w-5 accent-brand-blue"
              />
              {copy.highContrast}
            </label>
          </div>

          <div className="sm:col-span-2 flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-touch items-center gap-2 rounded-control bg-brand-blue px-5 py-2.5 text-sm font-extrabold text-white disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : "Save Settings"}
            </button>
            {savedMsg && <span className="text-xs font-bold text-status-success">{savedMsg}</span>}
          </div>
        </form>
      </section>

      {/* Assisted Mode */}
      <section className="space-y-3 rounded-card border border-brand-blue/15 bg-brand-surface p-6 shadow-sm dark:border-sky-300/20">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-brand-heading">
          <UserCheck className="h-5 w-5 text-status-warning" />
          {copy.assistedTitle}
        </h2>
        {assistedSession?.active ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-brand-saffron-light p-4 text-sm font-bold text-brand-ink">
            <span>
              Active: {assistedSession.helperId} ({assistedSession.centreCode})
            </span>
            <button
              type="button"
              onClick={() => void endAssisted()}
              className="min-h-touch rounded-control bg-brand-blue px-4 py-2 text-xs font-bold text-white"
            >
              End Assisted Mode
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-3">
            <input
              type="text"
              value={helperId}
              onChange={(e) => setHelperId(e.target.value)}
              aria-label="Helper ID"
              className="min-h-touch rounded-control border border-brand-blue/25 bg-brand-surface px-3 py-2 text-sm font-bold text-brand-ink dark:border-sky-300/25"
            />
            <input
              type="text"
              value={centreCode}
              onChange={(e) => setCentreCode(e.target.value)}
              aria-label="Centre Code"
              className="min-h-touch rounded-control border border-brand-blue/25 bg-brand-surface px-3 py-2 text-sm font-bold text-brand-ink dark:border-sky-300/25"
            />
            <button
              type="button"
              onClick={() => void startAssisted(helperId, centreCode)}
              className="min-h-touch rounded-control bg-brand-saffron px-4 py-2 text-sm font-extrabold text-brand-blue-dark"
            >
              Enable Assisted Mode
            </button>
          </div>
        )}
      </section>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => updateSessionSettings({ personaRef: "gig-rider", simulateMode: "none" })}
          className="inline-flex min-h-touch items-center gap-2 rounded-control border border-brand-blue/25 bg-brand-surface px-4 py-2 text-sm font-bold text-brand-heading dark:border-sky-300/25"
        >
          <RefreshCw className="h-4 w-4" />
          {copy.resetAccount}
        </button>
        <button
          type="button"
          onClick={logout}
          className="inline-flex min-h-touch items-center gap-2 rounded-control bg-red-700 px-4 py-2 text-sm font-extrabold text-white dark:bg-red-600"
        >
          <LogOut className="h-4 w-4" />
          {copy.logoutBtn}
        </button>
      </div>
    </div>
  );
}
