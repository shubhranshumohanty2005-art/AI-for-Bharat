import type { ApiError, Lang } from "@/lib/contracts";

export type SpeechLangTag = "en-IN" | "hi-IN" | "or-IN";
export type SpeechRate = 0.8 | 1.0 | 1.2;

export const SPEECH_LANG_MAP: Record<Lang, SpeechLangTag> = {
  en: "en-IN",
  hi: "hi-IN",
  or: "or-IN",
};

export const SPEECH_RATES: readonly SpeechRate[] = [0.8, 1.0, 1.2] as const;

export type SpeechErrorCode =
  | "unsupported"
  | "language-unsupported"
  | "permission-denied"
  | "no-speech"
  | "network"
  | "aborted"
  | "unknown";

export interface SpeechErrorInfo {
  code: SpeechErrorCode;
  messageKey: string;
  rawError?: string;
}

export interface SpeakOptions {
  lang: Lang | SpeechLangTag;
  rate?: SpeechRate;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (err: SpeechErrorInfo) => void;
}

export interface ListenOptions {
  lang: Lang | SpeechLangTag;
  interimResults?: boolean;
  continuous?: boolean;
  onInterim?: (transcript: string) => void;
  onResult: (transcript: string, confidence: number) => void;
  onError?: (err: SpeechErrorInfo) => void;
  onEnd?: () => void;
}

export interface ListenHandle {
  supported: boolean;
  stop: () => void;
  abort: () => void;
}

export interface TranscribeResponse {
  text: string;
  lang: Lang;
  provider: "groq-whisper" | "fallback";
  confidence: number;
}

export class VoiceTranscribeError extends Error {
  readonly status: number;
  readonly code: string;
  readonly messageKey: string;

  constructor(message: string, status: number, code: string, messageKey: string) {
    super(message);
    this.name = "VoiceTranscribeError";
    this.status = status;
    this.code = code;
    this.messageKey = messageKey;
  }
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike | undefined;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike | undefined;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface WindowWithSpeech extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

let activeRecognition: SpeechRecognitionInstance | null = null;
let currentRate: SpeechRate = 1.0;
let lastSpoken: { text: string; lang: Lang | SpeechLangTag; rate: SpeechRate } | null = null;

export function toSpeechLangTag(lang: Lang | SpeechLangTag): SpeechLangTag {
  if (lang === "en-IN" || lang === "hi-IN" || lang === "or-IN") {
    return lang;
  }
  return SPEECH_LANG_MAP[lang] ?? "en-IN";
}

export function fromSpeechLangTag(tag: string): Lang {
  const lower = tag.toLowerCase();
  if (lower.startsWith("hi")) return "hi";
  if (lower.startsWith("or")) return "or";
  return "en";
}

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") {
    return null;
  }
  const win = window as WindowWithSpeech;
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.speechSynthesis !== "undefined" &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

export function isLanguageVoiceSupported(lang: Lang | SpeechLangTag): boolean {
  if (!isSpeechSynthesisSupported()) {
    return false;
  }
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) {
    // Voices may load asynchronously; do not prematurely mark unsupported.
    return true;
  }
  const target = toSpeechLangTag(lang).toLowerCase();
  const base = target.split("-")[0] ?? "en";
  return voices.some((v) => {
    const vLang = v.lang.toLowerCase();
    return vLang === target || vLang.startsWith(`${base}-`) || vLang === base;
  });
}

function pickVoice(langTag: SpeechLangTag): SpeechSynthesisVoice | null {
  if (!isSpeechSynthesisSupported()) {
    return null;
  }
  const voices = window.speechSynthesis.getVoices();
  const target = langTag.toLowerCase();
  const base = target.split("-")[0] ?? "en";

  return (
    voices.find((v) => v.lang.toLowerCase() === target) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(`${base}-`)) ??
    voices.find((v) => v.lang.toLowerCase() === base) ??
    null
  );
}

export function normalizeRate(rate?: number): SpeechRate {
  if (rate === 0.8 || rate === 1.0 || rate === 1.2) {
    return rate;
  }
  return 1.0;
}

export function setSpeechRate(rate: SpeechRate): void {
  currentRate = normalizeRate(rate);
}

export function getSpeechRate(): SpeechRate {
  return currentRate;
}

export function getLastSpoken(): { text: string; lang: Lang | SpeechLangTag; rate: SpeechRate } | null {
  return lastSpoken;
}

export function stopSpeaking(): void {
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function stopListening(): void {
  if (activeRecognition) {
    try {
      activeRecognition.stop();
    } catch {
      // Ignore invalid state if recognition already ended
    }
    activeRecognition = null;
  }
}

export function stop(): void {
  stopSpeaking();
  stopListening();
}

export function speak(text: string, options: SpeakOptions): boolean {
  const trimmed = text.trim();
  const rate = normalizeRate(options.rate ?? currentRate);
  currentRate = rate;

  if (!trimmed) {
    return false;
  }

  lastSpoken = { text: trimmed, lang: options.lang, rate };

  if (!isSpeechSynthesisSupported()) {
    options.onError?.({
      code: "unsupported",
      messageKey: "voice.unsupportedDesc",
    });
    return false;
  }

  const langTag = toSpeechLangTag(options.lang);
  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(trimmed);
  utterance.lang = langTag;
  utterance.rate = rate;

  const voice = pickVoice(langTag);
  if (voice) {
    utterance.voice = voice;
  }

  utterance.onstart = () => {
    options.onStart?.();
  };
  utterance.onend = () => {
    options.onEnd?.();
  };
  utterance.onerror = (event) => {
    const raw = event.error;
    const code: SpeechErrorCode =
      raw === "language-unavailable" || raw === "voice-unavailable"
        ? "language-unsupported"
        : raw === "canceled" || raw === "interrupted"
          ? "aborted"
          : "unknown";
    options.onError?.({
      code,
      messageKey:
        code === "language-unsupported" ? "voice.unsupportedDesc" : "errors.generic",
      rawError: raw,
    });
  };

  window.speechSynthesis.speak(utterance);
  return true;
}

export function replay(
  overrideRate?: SpeechRate,
  callbacks?: Omit<SpeakOptions, "lang" | "rate">
): boolean {
  if (!lastSpoken) {
    return false;
  }
  const rate = overrideRate ? normalizeRate(overrideRate) : lastSpoken.rate;
  return speak(lastSpoken.text, {
    lang: lastSpoken.lang,
    rate,
    ...callbacks,
  });
}

function mapRecognitionError(raw: string): SpeechErrorInfo {
  switch (raw) {
    case "not-allowed":
    case "service-not-allowed":
      return {
        code: "permission-denied",
        messageKey: "voice.micDenied",
        rawError: raw,
      };
    case "language-not-supported":
      return {
        code: "language-unsupported",
        messageKey: "voice.unsupportedDesc",
        rawError: raw,
      };
    case "no-speech":
      return {
        code: "no-speech",
        messageKey: "voice.samplePrompt",
        rawError: raw,
      };
    case "network":
      return {
        code: "network",
        messageKey: "errors.network_error",
        rawError: raw,
      };
    case "aborted":
      return {
        code: "aborted",
        messageKey: "voice.stop",
        rawError: raw,
      };
    default:
      return {
        code: "unknown",
        messageKey: "voice.unsupportedDesc",
        rawError: raw,
      };
  }
}

export function startListening(options: ListenOptions): ListenHandle {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    options.onError?.({
      code: "unsupported",
      messageKey: "voice.unsupportedDesc",
    });
    return {
      supported: false,
      stop: () => undefined,
      abort: () => undefined,
    };
  }

  stopListening();

  const recognition = new Ctor();
  recognition.lang = toSpeechLangTag(options.lang);
  recognition.interimResults = options.interimResults ?? true;
  recognition.continuous = options.continuous ?? false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    let interimText = "";
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      if (!result) continue;
      const alt = result[0];
      if (!alt) continue;
      if (result.isFinal) {
        options.onResult(alt.transcript.trim(), alt.confidence ?? 0.9);
      } else {
        interimText += alt.transcript;
      }
    }
    if (interimText && options.onInterim) {
      options.onInterim(interimText.trim());
    }
  };

  recognition.onerror = (event) => {
    options.onError?.(mapRecognitionError(event.error));
  };

  recognition.onend = () => {
    if (activeRecognition === recognition) {
      activeRecognition = null;
    }
    options.onEnd?.();
  };

  activeRecognition = recognition;
  try {
    recognition.start();
  } catch (err) {
    activeRecognition = null;
    options.onError?.({
      code: "unknown",
      messageKey: "voice.unsupportedDesc",
      rawError: err instanceof Error ? err.message : String(err),
    });
    return {
      supported: false,
      stop: () => undefined,
      abort: () => undefined,
    };
  }

  return {
    supported: true,
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // Ignore already stopped
      }
    },
    abort: () => {
      try {
        recognition.abort();
      } catch {
        // Ignore already aborted
      }
    },
  };
}

function inferAudioFilename(blob: Blob): string {
  const mime = blob.type.toLowerCase();
  if (mime.includes("wav")) return "audio.wav";
  if (mime.includes("ogg")) return "audio.ogg";
  if (mime.includes("mp4") || mime.includes("m4a")) return "audio.m4a";
  if (mime.includes("mpeg") || mime.includes("mp3")) return "audio.mp3";
  return "audio.webm";
}

/**
 * Fallback transcription via POST /api/transcribe when browser SpeechRecognition
 * is unavailable or unsupported for the user's selected language (F6).
 */
export async function transcribeViaServer(
  audioBlob: Blob,
  lang: Lang,
  options?: { signal?: AbortSignal; endpoint?: string; headers?: Record<string, string> }
): Promise<TranscribeResponse> {
  const formData = new FormData();
  formData.append("audio", audioBlob, inferAudioFilename(audioBlob));
  formData.append("lang", lang);

  const response = await fetch(options?.endpoint ?? "/api/transcribe", {
    method: "POST",
    body: formData,
    headers: options?.headers,
    signal: options?.signal,
  });

  if (!response.ok) {
    let apiErr: Partial<ApiError> = {};
    try {
      apiErr = (await response.json()) as Partial<ApiError>;
    } catch {
      // Non-JSON error body
    }
    throw new VoiceTranscribeError(
      `Transcription failed (${response.status})`,
      response.status,
      apiErr.code ?? "STT_UNAVAILABLE",
      apiErr.message_key ?? "errors.stt_unavailable"
    );
  }

  return (await response.json()) as TranscribeResponse;
}

/**
 * Submit typed text through /api/transcribe JSON fallback mode.
 */
export async function transcribeTextFallback(
  textFallback: string,
  lang: Lang,
  options?: { signal?: AbortSignal; endpoint?: string; headers?: Record<string, string> }
): Promise<TranscribeResponse> {
  const response = await fetch(options?.endpoint ?? "/api/transcribe", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    body: JSON.stringify({ textFallback, lang }),
    signal: options?.signal,
  });

  if (!response.ok) {
    let apiErr: Partial<ApiError> = {};
    try {
      apiErr = (await response.json()) as Partial<ApiError>;
    } catch {
      // Non-JSON error body
    }
    throw new VoiceTranscribeError(
      `Text fallback failed (${response.status})`,
      response.status,
      apiErr.code ?? "VALIDATION_ERROR",
      apiErr.message_key ?? "errors.validation_error"
    );
  }

  return (await response.json()) as TranscribeResponse;
}
