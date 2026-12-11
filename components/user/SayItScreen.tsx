"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  FlaskConical,
  MessageSquareText,
  Mic,
  MicOff,
  Radio,
  Sparkles,
} from "lucide-react";
import type { Lang, SimulateFailureMode } from "@/lib/contracts";
import { getAuthHeaders } from "@/lib/api/userClient";
import { getUiExtras, t } from "@/lib/i18n/ui";
import {
  startListening,
  stopListening,
  transcribeViaServer,
  type ListenHandle,
} from "@/lib/voice/speech";
import { StepProgress } from "@/components/user/StepProgress";
import { JourneySkeleton } from "@/components/user/SkeletonAndError";

export interface SayItScreenProps {
  lang: Lang;
  initialQuery?: string;
  isProcessing?: boolean;
  simulateMode?: SimulateFailureMode;
  onSimulateModeChange?: (mode: SimulateFailureMode) => void;
  onSubmitQuery: (query: string) => void;
}

const SIMULATE_MODES: readonly SimulateFailureMode[] = [
  "none",
  "groq_fail",
  "nvidia_fail",
  "both_fail",
];

export function SayItScreen({
  lang,
  initialQuery = "",
  isProcessing = false,
  simulateMode = "none",
  onSimulateModeChange,
  onSubmitQuery,
}: SayItScreenProps) {
  const ui = getUiExtras(lang);
  const [query, setQuery] = useState(initialQuery);
  const [listening, setListening] = useState(false);
  const [recordingServer, setRecordingServer] = useState(false);
  const [speechFailed, setSpeechFailed] = useState(false);
  const [speechFailureMsg, setSpeechFailureMsg] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const listenHandleRef = useRef<ListenHandle | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  useEffect(() => {
    return () => {
      listenHandleRef.current?.stop();
      stopListening();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  if (isProcessing) {
    return (
      <div>
        <StepProgress lang={lang} currentStep={1} />
        <JourneySkeleton label={ui.sayIt.loadingProfile} />
      </div>
    );
  }

  const handleToggleMic = () => {
    setValidationError(null);
    if (listening) {
      listenHandleRef.current?.stop();
      listenHandleRef.current = null;
      setListening(false);
      return;
    }

    setSpeechFailed(false);
    setSpeechFailureMsg(null);
    setListening(true);

    const handle = startListening({
      lang,
      interimResults: true,
      onInterim: (interim) => {
        if (interim) setQuery(interim);
      },
      onResult: (transcript) => {
        if (transcript) setQuery(transcript);
        setListening(false);
      },
      onError: (err) => {
        setListening(false);
        setSpeechFailed(true);
        setSpeechFailureMsg(t(lang, err.messageKey));
      },
      onEnd: () => {
        setListening(false);
      },
    });
    listenHandleRef.current = handle;
    if (!handle.supported) {
      setListening(false);
      setSpeechFailed(true);
      setSpeechFailureMsg(t(lang, "voice.unsupportedDesc"));
    }
  };

  const handleServerRecordToggle = async () => {
    setValidationError(null);
    if (recordingServer && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecordingServer(false);
      return;
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setSpeechFailed(true);
      setSpeechFailureMsg(t(lang, "voice.unsupportedDesc"));
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        try {
          const authHeaders = await getAuthHeaders();
          const result = await transcribeViaServer(blob, lang, {
            headers: authHeaders,
          });
          if (result.text) {
            setQuery(result.text);
            setSpeechFailed(false);
          } else {
            setSpeechFailed(true);
          }
        } catch {
          setSpeechFailed(true);
          setSpeechFailureMsg(t(lang, "errors.stt_unavailable"));
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingServer(true);
    } catch {
      setSpeechFailed(true);
      setSpeechFailureMsg(t(lang, "voice.micDenied"));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setValidationError(ui.sayIt.emptyQueryError);
      return;
    }
    setValidationError(null);
    onSubmitQuery(trimmed);
  };

  return (
    <div className="space-y-5">
      <StepProgress lang={lang} currentStep={1} />

      <section className="rounded-card border border-brand-blue/15 bg-brand-surface p-5 shadow-sm dark:border-sky-300/20">
        <h1 className="text-2xl font-extrabold text-brand-heading">
          {t(lang, "nav.step1")} — {t(lang, "voice.tapToSpeak")}
        </h1>
        <p className="mt-1 text-base text-brand-ink-muted">
          {t(lang, "nav.step1Desc")}
        </p>

        {/* Large >=64px Accessible Mic Button */}
        <div className="my-6 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={handleToggleMic}
            aria-pressed={listening}
            aria-label={
              listening ? t(lang, "voice.listening") : t(lang, "voice.tapToSpeak")
            }
            className={`relative flex h-24 w-24 min-h-[64px] min-w-[64px] items-center justify-center rounded-full border-4 shadow-md transition-colors ${
              listening
                ? "border-red-700 bg-red-700 text-white motion-safe:animate-pulse motion-reduce:animate-none dark:border-red-500 dark:bg-red-600"
                : "border-brand-blue bg-brand-saffron text-brand-blue-dark hover:bg-brand-saffron-dark hover:text-white"
            }`}
          >
            {listening ? (
              <MicOff className="h-10 w-10" aria-hidden="true" />
            ) : (
              <Mic className="h-10 w-10" aria-hidden="true" />
            )}
          </button>

          <p
            aria-live="polite"
            className="text-center text-base font-bold text-brand-heading"
          >
            {listening ? t(lang, "voice.listening") : ui.sayIt.micIdleHint}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleServerRecordToggle}
              className="inline-flex min-h-touch items-center gap-1.5 rounded-control border border-brand-blue/25 bg-brand-cream px-3 py-1.5 text-xs font-bold text-brand-heading hover:bg-brand-muted dark:border-sky-300/25"
            >
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {recordingServer
                  ? ui.sayIt.stopAndTranscribe
                  : t(lang, "voice.serverTranscribe")}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setListening(false);
                setSpeechFailed(true);
                setSpeechFailureMsg(t(lang, "voice.unsupportedDesc"));
              }}
              className="inline-flex min-h-touch items-center gap-1.5 rounded-control border border-brand-blue/20 bg-brand-cream px-3 py-1.5 text-xs font-semibold text-brand-ink-muted hover:bg-brand-muted"
            >
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{ui.sayIt.simulateSpeechFail}</span>
            </button>
          </div>
        </div>

        {/* Speech Failure Notice Fallback (F6) */}
        {speechFailed && (
          <div
            role="status"
            aria-live="polite"
            className="mb-5 flex items-start gap-3 rounded-control border-2 border-status-warning bg-status-warning-bg p-3.5 text-status-warning"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-extrabold">
                {t(lang, "voice.unsupportedTitle")}
              </p>
              <p className="text-sm font-medium">
                {speechFailureMsg ?? t(lang, "voice.unsupportedDesc")}
              </p>
            </div>
          </div>
        )}

        {/* Example Prompt Chips in Chosen Language */}
        <div className="mb-5">
          <h2 className="mb-2 flex items-center gap-1.5 text-sm font-extrabold text-brand-heading">
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{ui.sayIt.examplesTitle}</span>
          </h2>
          <div className="flex flex-wrap gap-2">
            {ui.sayIt.examples.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => {
                  setQuery(sample);
                  setValidationError(null);
                }}
                className="inline-flex min-h-touch min-w-touch items-center gap-1.5 rounded-control border border-brand-blue/30 bg-brand-cream px-3.5 py-2 text-left text-sm font-bold text-brand-heading hover:bg-brand-muted dark:border-sky-300/25"
              >
                <MessageSquareText className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{sample}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Dev Failure Simulation Selector */}
        {onSimulateModeChange && (
          <div className="mb-5 rounded-control border border-brand-blue/15 bg-brand-cream p-3 dark:border-sky-300/20">
            <label
              htmlFor="sayit-simulate-select"
              className="mb-1 flex items-center gap-1.5 text-xs font-extrabold text-brand-heading"
            >
              <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{ui.welcome.simulateAiLabel}</span>
            </label>
            <select
              id="sayit-simulate-select"
              value={simulateMode}
              onChange={(e) =>
                onSimulateModeChange(e.target.value as SimulateFailureMode)
              }
              className="min-h-touch w-full rounded-control border border-brand-blue/25 bg-brand-surface px-3 py-1.5 text-sm font-semibold text-brand-ink dark:border-sky-300/25"
            >
              {SIMULATE_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {ui.welcome.simulateOptions[mode]}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Text Input Fallback */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="sayit-query-input"
              className="mb-1.5 block text-sm font-extrabold text-brand-heading"
            >
              {t(lang, "voice.typeInstead")}
            </label>
            <textarea
              id="sayit-query-input"
              rows={3}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setValidationError(null);
              }}
              placeholder={t(lang, "voice.fallbackPlaceholder")}
              className="w-full rounded-control border-2 border-brand-blue/30 bg-brand-cream p-3.5 text-base font-medium text-brand-ink focus:border-brand-blue dark:border-sky-300/25"
            />
          </div>

          {validationError && (
            <p
              role="alert"
              className="rounded-control border border-status-danger bg-status-danger-bg px-3 py-2 text-sm font-bold text-status-danger"
            >
              {validationError}
            </p>
          )}

          <button
            type="submit"
            className="inline-flex min-h-touch w-full items-center justify-center gap-2 rounded-control bg-brand-blue px-6 py-3.5 text-base font-extrabold text-white hover:bg-brand-blue-dark"
          >
            <span>{ui.sayIt.submitButton}</span>
            <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
          </button>
        </form>
      </section>
    </div>
  );
}
