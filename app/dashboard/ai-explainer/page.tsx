"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bot,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Square,
  Trash2,
  User,
  UserCheck,
  Volume2,
} from "lucide-react";
import type { AiTier, Explanation } from "@/lib/contracts";
import { getRedesignCopy } from "@/lib/i18n/redesign";
import { t } from "@/lib/i18n";
import {
  isSpeechRecognitionSupported,
  speak,
  startListening,
  stopSpeaking,
  type SpeechRate,
} from "@/lib/voice/speech";
import { useBorrower } from "@/components/dashboard/BorrowerContext";

interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  text: string;
  tier?: AiTier;
  confidence?: number;
  needsHuman?: boolean;
  reasons?: Explanation["reasons"];
}

function answerGeneralCreditQuestion(q: string): string {
  const lower = q.toLowerCase();
  if (lower.includes("secured")) {
    return "A secured loan is backed by an asset like a fixed deposit or gold. Because lender risk is lower, starter secured loans are easier for first-time borrowers to get and build repayment records.";
  }
  if (lower.includes("utilisation") || lower.includes("utilization")) {
    return "Credit utilisation is how much of your credit limit you currently use. Keeping usage below 30% of your limit helps keep your credit profile healthy.";
  }
  if (lower.includes("cibil") || lower.includes("score")) {
    return "If you have never taken a bank loan or credit card, credit bureaus have no repayment file ('Thin File / No Record'). Grant consent in Consent Center to build an illustrative Cash-Flow Readiness profile instead.";
  }
  return "Banks look for regular income, positive monthly savings, and on-time bill payments. You can grant consent in the Consent Center so AI Explainer analyzes your personal cash-flow pattern.";
}

export default function AiExplainerPage() {
  const { lang, session, activeConsent, explanation, busy, askAiExplainer } = useBorrower();
  const copy = getRedesignCopy(lang).dashboard.aiExplainer;

  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [listening, setListening] = useState(false);
  const [speechFailed, setSpeechFailed] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [speed, setSpeed] = useState<SpeechRate>(session?.speechRate ?? 1.0);
  const stopListenRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (explanation && messages.length === 0) {
      setMessages([
        {
          id: "initial-exp",
          role: "assistant",
          text: explanation.explanation,
          tier: explanation.tier,
          confidence: explanation.confidence,
          needsHuman: explanation.needs_human || explanation.confidence < 0.7,
          reasons: explanation.reasons,
        },
      ]);
    }
  }, [explanation, messages.length]);

  useEffect(() => {
    return () => {
      stopListenRef.current?.();
      stopSpeaking();
    };
  }, []);

  function handleMicToggle() {
    if (listening) {
      stopListenRef.current?.();
      stopListenRef.current = null;
      setListening(false);
      return;
    }
    if (!isSpeechRecognitionSupported()) {
      setSpeechFailed(true);
      return;
    }
    setSpeechFailed(false);
    setListening(true);
    const ctrl = startListening({
      lang,
      onResult: (transcript) => {
        setQuestion(transcript);
        setListening(false);
      },
      onError: () => {
        setListening(false);
        setSpeechFailed(true);
      },
      onEnd: () => setListening(false),
    });
    stopListenRef.current = () => ctrl.stop();
  }

  async function handleAsk(text: string) {
    const q = text.trim();
    if (!q) return;
    setQuestion("");
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", text: q }]);

    if (!activeConsent) {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: answerGeneralCreditQuestion(q),
          tier: "template",
          confidence: 0.9,
          needsHuman: false,
        },
      ]);
      return;
    }

    const res = await askAiExplainer(q);
    if (res) {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: res.explanation,
          tier: res.tier,
          confidence: res.confidence,
          needsHuman: res.needs_human || res.confidence < 0.7,
          reasons: res.reasons,
        },
      ]);
    }
  }

  function handleSpeak(id: string, text: string, rate = speed) {
    setSpeakingId(id);
    speak(text, { lang, rate, onEnd: () => setSpeakingId(null) });
  }

  const allQuestions = [
    ...copy.sampleQuestions,
    "What is a credit score?",
    "What is credit utilisation?",
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-card border border-brand-blue/15 bg-brand-surface p-6 shadow-sm dark:border-sky-300/20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black text-brand-heading">{copy.heading}</h1>
            <p className="mt-1 text-sm text-brand-ink-muted">{copy.subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            {([0.8, 1.0, 1.2] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setSpeed(r)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  speed === r ? "bg-brand-blue text-white" : "bg-brand-cream text-brand-heading"
                }`}
              >
                {r}x
              </button>
            ))}
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setSpeakingId(null);
                  setMessages([]);
                }}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-control border border-brand-blue/25 px-3 py-1 text-xs font-bold text-brand-ink hover:bg-brand-muted dark:border-sky-300/25"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            )}
          </div>
        </div>

        {!activeConsent && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-control border border-brand-saffron-dark/40 bg-brand-saffron-light p-3.5">
            <p className="text-xs font-bold text-brand-ink">
              General credit Q&amp;A is active. Grant consent to personalize answers from your synthetic cash-flow profile.
            </p>
            <Link
              href="/dashboard/consent"
              className="inline-flex min-h-[38px] items-center rounded-control bg-brand-blue px-3.5 py-1.5 text-xs font-extrabold text-white"
            >
              Go to Consent Center
            </Link>
          </div>
        )}

        {/* Chat History */}
        <div className="mt-5 max-h-[380px] space-y-3 overflow-y-auto rounded-control border border-brand-blue/15 bg-brand-cream p-4">
          {messages.length === 0 ? (
            <p className="text-center text-sm font-semibold text-brand-ink-muted py-6">
              Ask a question by tapping the microphone or clicking any suggested question below.
            </p>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-3 ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-card p-4 text-sm shadow-sm ${
                    m.role === "user"
                      ? "bg-brand-blue text-white"
                      : "border border-brand-blue/15 bg-brand-surface text-brand-ink dark:border-sky-300/20"
                  }`}
                >
                  <div className="mb-1 flex flex-wrap items-center gap-2 text-xs font-extrabold">
                    {m.role === "user" ? (
                      <>
                        <User className="h-3.5 w-3.5" />
                        <span>You</span>
                      </>
                    ) : (
                      <>
                        <Bot className="h-3.5 w-3.5 text-status-warning" />
                        <span className="text-brand-heading">CreditSetu AI ({m.tier ?? "template"})</span>
                        {m.confidence !== undefined && (
                          <span className="rounded bg-brand-cream px-2 py-0.5 text-[11px] text-brand-heading">
                            {Math.round(m.confidence * 100)}%
                          </span>
                        )}
                      </>
                    )}
                  </div>
                  <p className="leading-relaxed">{m.text}</p>
                  {m.needsHuman && (
                    <p className="mt-2 flex items-center gap-1.5 rounded bg-status-info-bg px-2.5 py-1 text-xs font-bold text-status-info">
                      <UserCheck className="h-3.5 w-3.5" />
                      {copy.humanEscalation}
                    </p>
                  )}
                  {m.reasons && m.reasons.length > 0 && (
                    <div className="mt-2 space-y-1">
                      {m.reasons.map((r) => (
                        <p key={r.code} className="rounded bg-brand-cream px-2.5 py-1 text-xs">
                          <strong className="text-brand-heading">{r.code}:</strong> {r.plain_text}
                        </p>
                      ))}
                    </div>
                  )}
                  {m.role === "assistant" && (
                    <div className="mt-2 flex gap-2">
                      {speakingId === m.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            stopSpeaking();
                            setSpeakingId(null);
                          }}
                          className="inline-flex items-center gap-1 rounded bg-red-700 px-2.5 py-1 text-xs font-bold text-white dark:bg-red-600"
                        >
                          <Square className="h-3 w-3" /> Stop
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSpeak(m.id, m.text)}
                          className="inline-flex items-center gap-1 rounded bg-brand-saffron px-2.5 py-1 text-xs font-extrabold text-brand-blue-dark"
                        >
                          <Volume2 className="h-3.5 w-3.5" /> Listen / Replay
                          <RotateCcw className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Input & Voice Controls */}
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-4">
          <div className="flex flex-col items-center justify-center rounded-card border border-brand-blue/15 bg-brand-cream p-4 text-center">
            <button
              type="button"
              onClick={handleMicToggle}
              aria-label={listening ? "Stop voice capture" : "Start voice capture"}
              className={`flex h-16 w-16 items-center justify-center rounded-full shadow-md transition-colors ${
                listening
                  ? "bg-red-700 text-white motion-safe:animate-pulse dark:bg-red-600"
                  : "bg-brand-saffron text-brand-blue-dark hover:bg-brand-saffron-dark hover:text-white"
              }`}
            >
              {listening ? <MicOff className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
            </button>
            <p className="mt-2 text-xs font-bold text-brand-heading">
              {listening ? "Listening..." : "Tap mic to speak"}
            </p>
            {speechFailed && (
              <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-status-warning">
                <AlertTriangle className="h-3 w-3" /> Text fallback ready
              </p>
            )}
          </div>

          <div className="lg:col-span-3 space-y-3">
            <div className="flex flex-wrap gap-2">
              {allQuestions.map((sq) => (
                <button
                  key={sq}
                  type="button"
                  onClick={() => void handleAsk(sq)}
                  className="rounded-control border border-brand-blue/20 bg-brand-cream px-3 py-1.5 text-xs font-bold text-brand-heading hover:bg-brand-muted dark:border-sky-300/25"
                >
                  {sq}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAsk(question);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={copy.askPlaceholder}
                className="min-h-touch flex-1 rounded-control border-2 border-brand-blue/25 bg-brand-surface px-4 py-2 text-sm font-medium text-brand-ink dark:border-sky-300/25"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-touch items-center gap-2 rounded-control bg-brand-blue px-5 py-2 text-sm font-extrabold text-white hover:bg-brand-blue-dark disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Send
              </button>
            </form>
          </div>
        </div>

        <div className="mt-5 space-y-1 rounded-control border border-brand-blue/10 bg-brand-muted p-4 text-xs text-brand-ink-muted dark:border-sky-300/20">
          <p className="font-extrabold text-brand-heading">{t(lang, "jargon.title")}:</p>
          {(["utilisation", "bureau", "secured_loan", "thin_file"] as const).map((k) => (
            <p key={k}>{t(lang, `jargon.${k}`)}</p>
          ))}
        </div>
      </section>
    </div>
  );
}
