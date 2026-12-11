"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Cpu,
  Info,
  MessageCircle,
  RotateCcw,
  Square,
  UserCheck,
  Volume2,
} from "lucide-react";
import type { CashflowProfile, Explanation, Lang } from "@/lib/contracts";
import { getUiExtras, t } from "@/lib/i18n/ui";
import {
  replay,
  speak,
  SPEECH_RATES,
  stopSpeaking,
  type SpeechRate,
} from "@/lib/voice/speech";
import { StepProgress } from "@/components/user/StepProgress";

export interface CheckItScreenProps {
  lang: Lang;
  userQuery: string;
  profile: CashflowProfile;
  explanation: Explanation;
  onSeeResult: () => void;
  onBackToSayIt: () => void;
}

const JARGON_KEYS = [
  "utilisation",
  "bureau",
  "secured_loan",
  "thin_file",
] as const;

export function CheckItScreen({
  lang,
  userQuery,
  profile,
  explanation,
  onSeeResult,
  onBackToSayIt,
}: CheckItScreenProps) {
  const ui = getUiExtras(lang);
  const [speed, setSpeed] = useState<SpeechRate>(1.0);
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  const showHumanReviewNotice =
    explanation.needs_human ||
    explanation.confidence < 0.7 ||
    !profile.dataSufficient;

  const fullSpeechText = [
    explanation.explanation,
    ...explanation.reasons.map((r) => r.plain_text),
  ].join(". ");

  const startSpeaking = (chosenSpeed: SpeechRate) => {
    setIsSpeaking(true);
    const ok = speak(fullSpeechText, {
      lang,
      rate: chosenSpeed,
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
    if (!ok) setIsSpeaking(false);
  };

  const handleReplay = () => {
    setIsSpeaking(true);
    const ok = replay(speed, {
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
    if (!ok) {
      startSpeaking(speed);
    }
  };

  const handleSpeedChange = (nextSpeed: SpeechRate) => {
    setSpeed(nextSpeed);
    if (isSpeaking) {
      startSpeaking(nextSpeed);
    }
  };

  return (
    <div className="space-y-5">
      <StepProgress lang={lang} currentStep={2} />

      {/* User Question Recap */}
      <div className="flex items-start gap-3 rounded-control border border-brand-blue/20 bg-brand-surface px-4 py-3 dark:border-sky-300/20">
        <MessageCircle
          className="mt-0.5 h-5 w-5 shrink-0 text-brand-heading"
          aria-hidden="true"
        />
        <p className="text-base font-bold text-brand-heading">“{userQuery}”</p>
      </div>

      {/* Honest Human Review Escalation Notice (F1 / F5) */}
      {showHumanReviewNotice && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-3 rounded-card border-2 border-status-warning bg-brand-saffron-light p-4 text-brand-ink"
        >
          <UserCheck
            className="mt-0.5 h-6 w-6 shrink-0 text-brand-heading"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-lg font-extrabold text-brand-heading">
              {ui.checkIt.humanReviewTitle}
            </h2>
            <p className="mt-1 text-sm font-medium text-brand-ink">
              {ui.checkIt.humanReviewBody}
            </p>
          </div>
        </div>
      )}

      {/* Main Plain-Language Explanation Card + Listen Controls */}
      <section className="rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm dark:border-sky-300/20">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-2xl font-extrabold text-brand-heading">
              {ui.checkIt.title}
            </h1>
            <p className="mt-1 text-sm text-brand-ink-muted">
              {ui.checkIt.subtitle}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-control border border-brand-blue/20 bg-brand-cream px-2.5 py-1 text-xs font-bold text-brand-heading dark:border-sky-300/25">
            <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {ui.checkIt.tierLabel}: {explanation.tier ?? "template"} ·{" "}
              {Math.round(explanation.confidence * 100)}%
            </span>
          </span>
        </div>

        {/* Speech Synthesis Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-control border border-brand-blue/20 bg-brand-cream p-3 dark:border-sky-300/20">
          <div className="flex flex-wrap gap-2">
            {!isSpeaking ? (
              <button
                type="button"
                onClick={() => startSpeaking(speed)}
                className="inline-flex min-h-touch min-w-touch items-center gap-2 rounded-control bg-brand-blue px-4 py-2 text-sm font-extrabold text-white hover:bg-brand-blue-dark"
              >
                <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{t(lang, "voice.readAloud")}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setIsSpeaking(false);
                }}
                className="inline-flex min-h-touch min-w-touch items-center gap-2 rounded-control bg-red-700 px-4 py-2 text-sm font-extrabold text-white dark:bg-red-600"
              >
                <Square className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t(lang, "voice.stop")}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex min-h-touch min-w-touch items-center gap-2 rounded-control border border-brand-blue/30 bg-brand-surface px-3.5 py-2 text-sm font-bold text-brand-heading hover:bg-brand-muted dark:border-sky-300/25"
            >
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t(lang, "voice.replay")}</span>
            </button>
          </div>

          <div
            role="group"
            aria-label={t(lang, "voice.speedLabel")}
            className="flex items-center gap-1.5"
          >
            <span className="text-xs font-bold text-brand-ink-muted">
              {t(lang, "voice.speedLabel")}:
            </span>
            {SPEECH_RATES.map((s) => {
              const active = speed === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => handleSpeedChange(s)}
                  aria-pressed={active}
                  className={`min-h-touch min-w-touch rounded-control border px-2.5 py-1 text-sm font-bold ${
                    active
                      ? "border-brand-blue bg-brand-blue text-white"
                      : "border-brand-blue/25 bg-brand-surface text-brand-heading hover:bg-brand-muted dark:border-sky-300/25"
                  }`}
                >
                  {s.toFixed(1)}x
                </button>
              );
            })}
          </div>
        </div>

        <p className="mt-4 text-lg leading-relaxed text-brand-ink">
          {explanation.explanation}
        </p>

        {/* Plain-language Reason Cards */}
        <div className="mt-5 space-y-2.5">
          {explanation.reasons.map((r) => (
            <div
              key={r.code}
              className="flex items-start gap-3 rounded-control border border-brand-blue/15 bg-brand-cream p-3.5 dark:border-sky-300/20"
            >
              <Info
                className="mt-0.5 h-5 w-5 shrink-0 text-brand-heading"
                aria-hidden="true"
              />
              <p className="text-base font-medium text-brand-ink">
                {r.plain_text}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* One-line Jargon Explainers */}
      <section
        aria-labelledby="jargon-heading"
        className="rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm dark:border-sky-300/20"
      >
        <h2
          id="jargon-heading"
          className="flex items-center gap-2 text-lg font-extrabold text-brand-heading"
        >
          <BookOpen className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{t(lang, "jargon.title")}</span>
        </h2>
        <dl className="mt-3 space-y-2.5">
          {JARGON_KEYS.map((jKey) => {
            const fullLine = t(lang, `jargon.${jKey}`);
            const colonIdx = fullLine.indexOf(":");
            const term = colonIdx > 0 ? fullLine.slice(0, colonIdx) : jKey;
            const definition =
              colonIdx > 0 ? fullLine.slice(colonIdx + 1).trim() : fullLine;
            return (
              <div
                key={jKey}
                className="rounded-control border border-brand-blue/10 bg-brand-cream p-3 dark:border-sky-300/15"
              >
                <dt className="text-sm font-extrabold text-brand-heading">
                  {term}
                </dt>
                <dd className="mt-0.5 text-sm text-brand-ink">{definition}</dd>
              </div>
            );
          })}
        </dl>
      </section>

      {/* Actions */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={onBackToSayIt}
          className="inline-flex min-h-touch min-w-touch items-center justify-center gap-2 rounded-control border-2 border-brand-blue/30 bg-brand-surface px-5 py-3 text-base font-bold text-brand-heading hover:bg-brand-muted dark:border-sky-300/25"
        >
          <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{ui.checkIt.backToSayIt}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            stopSpeaking();
            setIsSpeaking(false);
            onSeeResult();
          }}
          className="inline-flex min-h-touch flex-1 items-center justify-center gap-2 rounded-control bg-brand-blue px-6 py-3.5 text-base font-extrabold text-white hover:bg-brand-blue-dark"
        >
          <span>{ui.checkIt.seeResultButton}</span>
          <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
