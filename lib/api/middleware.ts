import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import type { ApiError, Role } from "@/lib/contracts";
import { sha256Hex, writeAuditEvent } from "@/lib/audit/logger";
import { AppError, requireAuth, type AuthSession } from "@/lib/auth/session";
import {
  ServerTimer,
  getServerTimingHeader,
  incrementMemoryRateLimitBatch,
  incrementRateLimitBatch,
  recordServerTimingSpan,
  runWithServerTiming,
  type RateLimitBucketInput,
  type ServerTimingSpan,
} from "@/lib/cache";
import {
  StoreStateError,
  consumeRateLimitBucket,
  getIdempotencyRecord,
  saveIdempotencyRecord,
} from "@/lib/db/store";

export {
  ServerTimer,
  getServerTimingHeader,
  recordServerTimingSpan,
  runWithServerTiming,
  type ServerTimingSpan,
};

export function withServerTimingHeader<T extends NextResponse>(
  res: T,
  spans?: ServerTimingSpan[]
): T {
  const header =
    spans && spans.length > 0
      ? spans
          .map((s) => {
            const base = `${s.name};dur=${Math.max(0, s.durMs).toFixed(2)}`;
            return s.desc
              ? `${base};desc="${s.desc.replace(/"/g, "'")}"`
              : base;
          })
          .join(", ")
      : getServerTimingHeader(true);

  if (header) {
    res.headers.set("Server-Timing", header);
  }
  return res;
}

export function formatZodError(err: ZodError): ApiError {
  return {
    code: "VALIDATION_ERROR",
    message_key: "errors.validation_error",
    details: {
      issues: err.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    },
  };
}

export const PRIVATE_NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store",
  Vary: "Authorization",
} as const;

export function jsonError(
  status: number,
  code: string,
  messageKey: string,
  details?: Record<string, unknown>
): NextResponse<ApiError> {
  const payload: ApiError = {
    code,
    message_key: messageKey,
    ...(details ? { details } : {}),
  };
  return withServerTimingHeader(
    NextResponse.json(payload, {
      status,
      headers: PRIVATE_NO_STORE_HEADERS,
    })
  );
}

export function handleRouteError(err: unknown): NextResponse<ApiError> {
  if (err instanceof AppError) {
    return withServerTimingHeader(
      NextResponse.json(err.toApiError(), {
        status: err.status,
        headers: PRIVATE_NO_STORE_HEADERS,
      })
    );
  }
  if (err instanceof StoreStateError) {
    return jsonError(err.status, err.code, err.messageKey);
  }
  if (err instanceof ZodError) {
    return withServerTimingHeader(
      NextResponse.json(formatZodError(err), {
        status: 400,
        headers: PRIVATE_NO_STORE_HEADERS,
      })
    );
  }
  if (err instanceof Error && err.message === "STT_UNAVAILABLE") {
    return jsonError(503, "STT_UNAVAILABLE", "errors.stt_unavailable");
  }
  return jsonError(500, "INTERNAL_ERROR", "errors.internal_error");
}

export async function parseJsonBody<T>(
  req: Request,
  schema: ZodType<T>
): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new AppError(400, "VALIDATION_ERROR", "errors.invalid_json");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw parsed.error;
  }
  return parsed.data;
}

export function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "127.0.0.1";
}

export function getRateLimitPerMin(): number {
  const raw = Number(process.env.RATE_LIMIT_PER_MIN ?? "30");
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 30;
}

export async function enforceRateLimit(
  req: Request,
  session?: AuthSession,
  route?: string
): Promise<void> {
  const startedAt = performance.now();
  let source = "memory";

  try {
    const limit = getRateLimitPerMin();
    const ip = getClientIp(req);
    const buckets: RateLimitBucketInput[] = [
      { bucketKey: `ip:${ip}`, limit, windowMs: 60_000 },
    ];
    if (session) {
      buckets.push({
        bucketKey: `user:${session.userId}`,
        limit,
        windowMs: 60_000,
      });
    }

    let results = await incrementRateLimitBatch(buckets);
    if (results !== null) {
      source = "redis";
    } else if (process.env.RATE_LIMIT_DISTRIBUTED_FALLBACK === "true") {
      source = "firestore";
      results = await Promise.all(
        buckets.map(async (b) => ({
          bucketKey: b.bucketKey,
          ...(await consumeRateLimitBucket(b.bucketKey, b.limit, b.windowMs)),
        }))
      );
    } else {
      source = "memory";
      results = incrementMemoryRateLimitBatch(buckets);
    }

    const ipCheck = results[0];
    if (ipCheck && !ipCheck.allowed) {
      await writeAuditEvent({
        actorType: session
          ? session.role === "officer"
            ? "officer"
            : session.role === "admin"
              ? "admin"
              : "user"
          : "system",
        actorRef: session ? session.maskedRef : ip,
        role: session ? session.role : "user",
        action: "RATE_LIMITED",
        outputSummary: "Per-IP rate limit exceeded",
        metadata: {
          bucket: "ip",
          limit,
          route,
          retryAfterSec: ipCheck.retryAfterSec,
        },
      });
      throw new AppError(429, "RATE_LIMITED", "errors.rate_limited", {
        bucket: "ip",
        limit,
        retryAfterSec: ipCheck.retryAfterSec,
      });
    }

    const userCheck = session ? results[1] : undefined;
    if (session && userCheck && !userCheck.allowed) {
      await writeAuditEvent({
        actorType:
          session.role === "officer"
            ? "officer"
            : session.role === "admin"
              ? "admin"
              : "user",
        actorRef: session.maskedRef,
        role: session.role,
        action: "RATE_LIMITED",
        outputSummary: "Per-user rate limit exceeded",
        metadata: {
          bucket: "user",
          limit,
          route,
          retryAfterSec: userCheck.retryAfterSec,
        },
      });
      throw new AppError(429, "RATE_LIMITED", "errors.rate_limited", {
        bucket: "user",
        limit,
        retryAfterSec: userCheck.retryAfterSec,
      });
    }
  } finally {
    recordServerTimingSpan(
      "ratelimit",
      performance.now() - startedAt,
      source
    );
  }
}

export interface ApiContext {
  session: AuthSession;
}

export async function runProtectedMutation<
  TBody extends Record<string, unknown>,
>(params: {
  req: Request;
  route: string;
  roles?: readonly Role[];
  rateLimited?: boolean;
  handler: (ctx: ApiContext) => Promise<{ status: number; body: TBody }>;
}): Promise<NextResponse> {
  return runWithServerTiming(async (timer) => {
    try {
      const session = await timer.measure("auth", () =>
        requireAuth(params.req, params.roles)
      );

      if (params.rateLimited !== false) {
        await enforceRateLimit(params.req, session, params.route);
      }

      const idempotencyKey = params.req.headers.get("idempotency-key")?.trim();
      if (idempotencyKey) {
        const scopedKey = `${session.userId}:${params.route}:${idempotencyKey}`;
        const existing = await timer.measure("db", () =>
          getIdempotencyRecord(scopedKey)
        );
        if (existing) {
          return withServerTimingHeader(
            NextResponse.json(existing.responseBody, {
              status: existing.statusCode,
              headers: {
                ...PRIVATE_NO_STORE_HEADERS,
                "x-idempotent-replay": "true",
              },
            })
          );
        }

        const result = await timer.measure("handler", () =>
          params.handler({ session })
        );
        if (result.status >= 200 && result.status < 300) {
          await timer.measure("db", () =>
            saveIdempotencyRecord({
              key: scopedKey,
              route: params.route,
              responseHash: sha256Hex(result.body),
              statusCode: result.status,
              responseBody: result.body,
            })
          );
        }
        return withServerTimingHeader(
          NextResponse.json(result.body, {
            status: result.status,
            headers: PRIVATE_NO_STORE_HEADERS,
          })
        );
      }

      const result = await timer.measure("handler", () =>
        params.handler({ session })
      );
      return withServerTimingHeader(
        NextResponse.json(result.body, {
          status: result.status,
          headers: PRIVATE_NO_STORE_HEADERS,
        })
      );
    } catch (err) {
      return handleRouteError(err);
    }
  });
}
