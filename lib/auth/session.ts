import { ROLES, type ApiError, type Role } from "@/lib/contracts";
import { maskActorRef } from "@/lib/audit/sanitize";
import { ensureUser, getUserById } from "@/lib/db/store";
import { getAdminAuth } from "@/lib/firebase/admin";

export interface AuthSession {
  userId: string;
  role: Role;
  maskedRef: string;
  email: string | null;
  authMode: "firebase";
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

/**
 * Verifies the Firebase Bearer ID token, resolves the user's canonical role,
 * ensures a corresponding `users/{uid}` document exists, and returns AuthSession.
 */
export async function authenticateRequest(req: Request): Promise<AuthSession> {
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

  let decoded: Awaited<ReturnType<typeof adminAuth.verifyIdToken>>;
  try {
    decoded = await adminAuth.verifyIdToken(token);
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(401, "UNAUTHORIZED", "errors.invalid_token");
  }

  let role: Role;
  if (isValidRole(decoded.role)) {
    role = decoded.role;
  } else {
    const existingUser = await getUserById(decoded.uid);
    role = existingUser && isValidRole(existingUser.role) ? existingUser.role : "user";
  }

  const email = typeof decoded.email === "string" ? decoded.email : null;
  const maskedRef = maskActorRef(decoded.uid);

  const ensured = await ensureUser({
    id: decoded.uid,
    role,
    maskedRef,
    email,
  });

  return {
    userId: decoded.uid,
    role,
    maskedRef: ensured?.maskedRef ?? maskedRef,
    email,
    authMode: "firebase",
  };
}

export async function requireAuth(
  req: Request,
  allowedRoles?: readonly Role[]
): Promise<AuthSession> {
  const session = await authenticateRequest(req);
  if (allowedRoles && !allowedRoles.includes(session.role)) {
    throw new AppError(403, "FORBIDDEN", "errors.forbidden", {
      requiredRoles: allowedRoles,
    });
  }
  return session;
}

export function assertCaseOwnership(session: AuthSession, caseUserId: string): void {
  if (session.role === "user" && session.userId !== caseUserId) {
    throw new AppError(403, "FORBIDDEN", "errors.idor_forbidden");
  }
}
