import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import type { ApiError, Role } from "@/lib/contracts";
import { sha256Hex, writeAuditEvent } from "@/lib/audit/logger";
import { AppError, requireAuth, type AuthSession } from "@/lib/auth/session";
import {
  StoreStateError,
  consumeRateLimitBucket,
  getIdempotencyRecord,
  saveIdempotencyRecord,
} from "@/lib/db/store";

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
  return NextResponse.json(payload, {
    status,
    headers: PRIVATE_NO_STORE_HEADERS,
  });
}

export function handleRouteError(err: unknown): NextResponse<ApiError> {
  if (err instanceof AppError) {
    return NextResponse.json(err.toApiError(), {
      status: err.status,
      headers: PRIVATE_NO_STORE_HEADERS,
    });
  }
  if (err instanceof StoreStateError) {
    return jsonError(err.status, err.code, err.messageKey);
  }
  if (err instanceof ZodError) {
    return NextResponse.json(formatZodError(err), {
      status: 400,
      headers: PRIVATE_NO_STORE_HEADERS,
    });
  }
  if (err instanceof Error && err.message === "STT_UNAVAILABLE") {
    return jsonError(503, "STT_UNAVAILABLE", "errors.stt_unavailable");
  }
  return jsonError(500, "INTERNAL_ERROR", "errors.internal_error");
}

export async function parseJsonBody<T>(req: Request, schema: ZodType<T>): Promise<T> {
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
  const limit = getRateLimitPerMin();
  const ip = getClientIp(req);

  const ipCheck = await consumeRateLimitBucket(`ip:${ip}`, limit);
  if (!ipCheck.allowed) {
    await writeAuditEvent({
      actorType: session ? (session.role === "officer" ? "officer" : session.role === "admin" ? "admin" : "user") : "system",
      actorRef: session ? session.maskedRef : ip,
      role: session ? session.role : "user",
      action: "RATE_LIMITED",
      outputSummary: "Per-IP rate limit exceeded",
      metadata: { bucket: "ip", limit, route, retryAfterSec: ipCheck.retryAfterSec },
    });
    throw new AppError(429, "RATE_LIMITED", "errors.rate_limited", {
      bucket: "ip",
      limit,
      retryAfterSec: ipCheck.retryAfterSec,
    });
  }

  if (session) {
    const userCheck = await consumeRateLimitBucket(`user:${session.userId}`, limit);
    if (!userCheck.allowed) {
      await writeAuditEvent({
        actorType: session.role === "officer" ? "officer" : session.role === "admin" ? "admin" : "user",
        actorRef: session.maskedRef,
        role: session.role,
        action: "RATE_LIMITED",
        outputSummary: "Per-user rate limit exceeded",
        metadata: { bucket: "user", limit, route, retryAfterSec: userCheck.retryAfterSec },
      });
      throw new AppError(429, "RATE_LIMITED", "errors.rate_limited", {
        bucket: "user",
        limit,
        retryAfterSec: userCheck.retryAfterSec,
      });
    }
  }
}

export interface ApiContext {
  session: AuthSession;
}

export async function runProtectedMutation<TBody extends Record<string, unknown>>(params: {
  req: Request;
  route: string;
  roles?: readonly Role[];
  rateLimited?: boolean;
  handler: (ctx: ApiContext) => Promise<{ status: number; body: TBody }>;
}): Promise<NextResponse> {
  try {
    const session = await requireAuth(params.req, params.roles);

    if (params.rateLimited !== false) {
      await enforceRateLimit(params.req, session, params.route);
    }

    const idempotencyKey = params.req.headers.get("idempotency-key")?.trim();
    if (idempotencyKey) {
      const scopedKey = `${session.userId}:${params.route}:${idempotencyKey}`;
      const existing = await getIdempotencyRecord(scopedKey);
      if (existing) {
        return NextResponse.json(existing.responseBody, {
          status: existing.statusCode,
          headers: {
            ...PRIVATE_NO_STORE_HEADERS,
            "x-idempotent-replay": "true",
          },
        });
      }

      const result = await params.handler({ session });
      if (result.status >= 200 && result.status < 300) {
        await saveIdempotencyRecord({
          key: scopedKey,
          route: params.route,
          responseHash: sha256Hex(result.body),
          statusCode: result.status,
          responseBody: result.body,
        });
      }
      return NextResponse.json(result.body, {
        status: result.status,
        headers: PRIVATE_NO_STORE_HEADERS,
      });
    }

    const result = await params.handler({ session });
    return NextResponse.json(result.body, {
      status: result.status,
      headers: PRIVATE_NO_STORE_HEADERS,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
