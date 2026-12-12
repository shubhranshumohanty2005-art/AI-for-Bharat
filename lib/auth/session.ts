import { ROLES, type ApiError, type Role } from "@/lib/contracts";
import { maskActorRef } from "@/lib/audit/sanitize";
import { ensureUser, getUserById } from "@/lib/db/store";
import { getAdminAuth } from "@/lib/firebase/admin";

export interface AuthSession {
  userId: string;
  role: Role;
  maskedRef: string;
  email: string | null;
  tokenName?: string | null;
  signInProvider?: string | null;
  authProvider?: string | null;
  emailVerified?: boolean;
  hasRoleClaim?: boolean;
  authTime?: number | null;
  authMode: "firebase";
}

export interface AuthenticateOptions {
  skipEnsureUser?: boolean;
  maxAuthAgeSeconds?: number;
}

export interface RouteServerTimer {
  measure<T>(name: string, fn: () => Promise<T>): Promise<T>;
  add(name: string, durationMs: number): void;
  headerValue(): string;
  apply<T extends { headers: Headers }>(res: T): T;
}

export function createRouteTimer(): RouteServerTimer {
  const startedAt = performance.now();
  const spans: Array<{ name: string; dur: number }> = [];

  return {
    async measure<T>(name: string, fn: () => Promise<T>): Promise<T> {
      const t0 = performance.now();
      try {
        return await fn();
      } finally {
        spans.push({ name, dur: Math.max(0, performance.now() - t0) });
      }
    },
    add(name: string, durationMs: number): void {
      spans.push({ name, dur: Math.max(0, durationMs) });
    },
    headerValue(): string {
      const totalDur = Math.max(0, performance.now() - startedAt);
      const parts = spans.map((s) => `${s.name};dur=${s.dur.toFixed(1)}`);
      parts.push(`total;dur=${totalDur.toFixed(1)}`);
      return parts.join(", ");
    },
    apply<T extends { headers: Headers }>(res: T): T {
      if (!res.headers.has("Server-Timing")) {
        res.headers.set("Server-Timing", this.headerValue());
      }
      return res;
    },
  };
}

function normalizeAuthProvider(signInProvider: string | null): string {
  if (signInProvider === "google.com") return "google";
  if (signInProvider === "password") return "password";
  if (signInProvider && signInProvider.length > 0) return signInProvider;
  return "password";
}

export class AppError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly messageKey: string;
  public readonly details?: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    messageKey: string,
    details?: Record<string, unknown>
  ) {
    super(code);
    this.status = status;
    this.code = code;
    this.messageKey = messageKey;
    this.details = details;
  }

  toApiError(): ApiError {
    return {
      code: this.code,
      message_key: this.messageKey,
      ...(this.details ? { details: this.details } : {}),
    };
  }
}

function isValidRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

type DecodedIdToken = Awaited<
  ReturnType<ReturnType<typeof getAdminAuth>["verifyIdToken"]>
>;

const requestTokenCache = new WeakMap<Request, Promise<DecodedIdToken>>();
const requestSessionCache = new WeakMap<Request, Promise<AuthSession>>();

async function verifyRequestToken(req: Request): Promise<DecodedIdToken> {
  const cached = requestTokenCache.get(req);
  if (cached) {
    return cached;
  }

  const promise = (async () => {
    const authHeader = req.headers.get("authorization");
    if (!authHeader || !authHeader.toLowerCase().startsWith("bearer ")) {
      throw new AppError(401, "UNAUTHORIZED", "errors.unauthorized");
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError(401, "UNAUTHORIZED", "errors.unauthorized");
    }

    let adminAuth: ReturnType<typeof getAdminAuth>;
    try {
      adminAuth = getAdminAuth();
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(401, "UNAUTHORIZED", "errors.firebase_not_configured");
    }

    try {
      return await adminAuth.verifyIdToken(token);
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(401, "UNAUTHORIZED", "errors.invalid_token");
    }
  })();

  requestTokenCache.set(req, promise);
  return promise;
}

async function resolveAuthSession(
  req: Request,
  options?: AuthenticateOptions
): Promise<AuthSession> {
  const decoded = await verifyRequestToken(req);

  const hasRoleClaim = isValidRole(decoded.role);
  const skipEnsureUser = Boolean(options?.skipEnsureUser);

  const existingUser =
    hasRoleClaim && skipEnsureUser ? null : await getUserById(decoded.uid);

  const role: Role =
    hasRoleClaim && isValidRole(decoded.role)
      ? decoded.role
      : existingUser && isValidRole(existingUser.role)
        ? existingUser.role
        : "user";

  const email = typeof decoded.email === "string" ? decoded.email : null;
  const tokenName =
    typeof decoded.name === "string" && decoded.name.trim().length > 0
      ? decoded.name.trim()
      : null;
  const rawProvider = (
    decoded.firebase as { sign_in_provider?: unknown } | undefined
  )?.sign_in_provider;
  const signInProvider =
    typeof rawProvider === "string" && rawProvider.length > 0
      ? rawProvider
      : null;
  const authProvider = normalizeAuthProvider(signInProvider);
  const emailVerified = decoded.email_verified === true;
  const authTime =
    typeof decoded.auth_time === "number" && Number.isFinite(decoded.auth_time)
      ? decoded.auth_time
      : null;
  const maskedRef = maskActorRef(decoded.uid);

  let ensuredMaskedRef: string | undefined;
  if (!skipEnsureUser) {
    const needsEnsureUser =
      !existingUser ||
      (emailVerified && existingUser.emailVerified !== true) ||
      (Boolean(signInProvider) &&
        !(existingUser.providers ?? []).includes(signInProvider!)) ||
      (Boolean(authProvider) && !existingUser.authProvider);

    if (needsEnsureUser) {
      const ensured = await ensureUser({
        id: decoded.uid,
        role,
        maskedRef,
        email,
        authProvider,
        providers: signInProvider ? [signInProvider] : undefined,
        emailVerified,
      });
      ensuredMaskedRef = ensured.maskedRef;
    } else {
      ensuredMaskedRef = existingUser.maskedRef;
    }
  }

  return {
    userId: decoded.uid,
    role,
    maskedRef: ensuredMaskedRef ?? existingUser?.maskedRef ?? maskedRef,
    email,
    tokenName,
    signInProvider,
    authProvider,
    emailVerified,
    hasRoleClaim,
    authTime,
    authMode: "firebase",
  };
}

/**
 * Verifies the Firebase Bearer ID token, resolves the user's canonical role,
 * ensures a corresponding `users/{uid}` document exists when needed, and
 * memoizes authentication per Request instance.
 */
export async function authenticateRequest(
  req: Request,
  options?: AuthenticateOptions
): Promise<AuthSession> {
  if (options?.skipEnsureUser) {
    return resolveAuthSession(req, options);
  }

  const cached = requestSessionCache.get(req);
  if (cached) {
    return cached;
  }

  const promise = resolveAuthSession(req, options);
  requestSessionCache.set(req, promise);
  return promise;
}

export async function requireAuth(
  req: Request,
  allowedRoles?: readonly Role[],
  options?: AuthenticateOptions
): Promise<AuthSession> {
  const session = await authenticateRequest(req, options);
  if (allowedRoles && !allowedRoles.includes(session.role)) {
    throw new AppError(403, "FORBIDDEN", "errors.forbidden", {
      requiredRoles: allowedRoles,
    });
  }

  const staffOnlyRoute =
    Boolean(allowedRoles) && !allowedRoles?.includes("user");
  if (staffOnlyRoute) {
    if (!session.hasRoleClaim) {
      throw new AppError(403, "FORBIDDEN", "errors.forbidden", {
        requiredRoles: allowedRoles,
        reason: "missing_role_claim",
      });
    }
    if (!session.emailVerified) {
      throw new AppError(403, "STAFF_EMAIL_UNVERIFIED", "errors.staff_email_unverified");
    }
  }

  if (typeof options?.maxAuthAgeSeconds === "number" && options.maxAuthAgeSeconds > 0) {
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      session.authTime === null ||
      session.authTime === undefined ||
      nowSec - session.authTime > options.maxAuthAgeSeconds
    ) {
      throw new AppError(401, "REAUTH_REQUIRED", "errors.reauth_required", {
        maxAuthAgeSeconds: options.maxAuthAgeSeconds,
      });
    }
  }

  return session;
}

export function assertCaseOwnership(session: AuthSession, caseUserId: string): void {
  if (session.role === "user" && session.userId !== caseUserId) {
    throw new AppError(403, "FORBIDDEN", "errors.idor_forbidden");
  }
}
