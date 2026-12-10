import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { ROLES, type ApiError, type Role } from "@/lib/contracts";
import { maskActorRef } from "@/lib/audit/sanitize";
import { DEMO_USERS_BY_ID } from "@/lib/db/seed-data";
import { ensureUser, getUserById } from "@/lib/db/store";

export interface AuthSession {
  userId: string;
  role: Role;
  maskedRef: string;
  authMode: "firebase" | "demo";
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

function isFirebaseAdminConfigured(): boolean {
  return Boolean(
    process.env.FIREBASE_ADMIN_PROJECT_ID &&
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL &&
      process.env.FIREBASE_ADMIN_PRIVATE_KEY
  );
}

function getFirebaseAdminApp(): App {
  const existing = getApps()[0];
  if (existing) return existing;

  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID!;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL!;
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY!.replace(/\\n/g, "\n");

  return initializeApp({
    credential: cert({ projectId, clientEmail, privateKey }),
  });
}

function parseCookies(cookieHeader: string | null): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function parseDemoSessionCookie(
  raw: string | undefined
): { userId?: string; role?: string } | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as { userId?: string; role?: string };
      return parsed;
    } catch {
      return null;
    }
  }
  if (trimmed.includes(":")) {
    const [userId, role] = trimmed.split(":");
    return { userId, role };
  }
  return { userId: trimmed };
}

export async function authenticateRequest(req: Request): Promise<AuthSession> {
  const authHeader = req.headers.get("authorization");

  // 1. Firebase Bearer ID Token path
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError(401, "UNAUTHORIZED", "errors.unauthorized");
    }
    if (!isFirebaseAdminConfigured()) {
      throw new AppError(401, "UNAUTHORIZED", "errors.firebase_not_configured");
    }
    try {
      const app = getFirebaseAdminApp();
      const decoded = await getAuth(app).verifyIdToken(token);
      const claimRole = decoded.role;
      const role: Role =
        typeof claimRole === "string" && (ROLES as readonly string[]).includes(claimRole)
          ? (claimRole as Role)
          : "user";
      const maskedRef = maskActorRef(decoded.uid);
      await ensureUser({
        id: decoded.uid,
        role,
        maskedRef,
        preferredLang: "en",
        personaRef: null,
      });
      return {
        userId: decoded.uid,
        role,
        maskedRef,
        authMode: "firebase",
      };
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(401, "UNAUTHORIZED", "errors.invalid_token");
    }
  }

  // 2. DEMO_MODE=true path (headers or creditsetu_demo_session cookie)
  if (process.env.DEMO_MODE === "true") {
    const headerUser = req.headers.get("x-demo-user")?.trim();
    const headerRole = req.headers.get("x-demo-role")?.trim();

    const cookies = parseCookies(req.headers.get("cookie"));
    const cookieSession = parseDemoSessionCookie(cookies["creditsetu_demo_session"]);

    const demoUserId = headerUser || cookieSession?.userId?.trim();
    const claimedRole = headerRole || cookieSession?.role?.trim();

    if (!demoUserId) {
      throw new AppError(401, "UNAUTHORIZED", "errors.unauthorized");
    }

    const userRecord = DEMO_USERS_BY_ID[demoUserId] ?? (await getUserById(demoUserId));
    if (!userRecord) {
      throw new AppError(401, "UNAUTHORIZED", "errors.unknown_demo_user");
    }

    // Prevent role spoofing / privilege escalation via x-demo-role header or cookie
    if (claimedRole) {
      if (!(ROLES as readonly string[]).includes(claimedRole) || claimedRole !== userRecord.role) {
        throw new AppError(403, "FORBIDDEN", "errors.role_mismatch", {
          expectedRole: userRecord.role,
        });
      }
    }

    return {
      userId: userRecord.id,
      role: userRecord.role,
      maskedRef: userRecord.maskedRef,
      authMode: "demo",
    };
  }

  throw new AppError(401, "UNAUTHORIZED", "errors.unauthorized");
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
