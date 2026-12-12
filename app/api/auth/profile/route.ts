import { NextResponse } from "next/server";
import { z } from "zod";
import { LANGS, type Lang } from "@/lib/contracts";
import { createRouteTimer, requireAuth } from "@/lib/auth/session";
import {
  PRIVATE_NO_STORE_HEADERS,
  enforceRateLimit,
  handleRouteError,
  parseJsonBody,
} from "@/lib/api/middleware";
import {
  ensureProfileFromPost,
  ensureUser,
  getUserById,
  updateUserProfile,
} from "@/lib/db/store";

export const runtime = "nodejs";
export const preferredRegion = "bom1";

const nullableTrimmed = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((val) => {
      if (val === undefined) return undefined;
      if (val === null || val.length === 0) return null;
      return val;
    });

const ProfileUpdateSchema = z.object({
  fullName: nullableTrimmed(120),
  mobile: nullableTrimmed(20),
  preferredLang: z.enum(LANGS as [Lang, ...Lang[]]).optional(),
  userCategory: nullableTrimmed(60),
  personaRef: nullableTrimmed(80),
});

export async function GET(req: Request) {
  const timer = createRouteTimer();
  try {
    const session = await timer.measure("auth", () => requireAuth(req));
    await timer.measure("ratelimit", () =>
      enforceRateLimit(req, session, "GET:/api/auth/profile")
    );

    const profile = await timer.measure("db", async () => {
      return (
        (await getUserById(session.userId)) ??
        (await ensureUser({
          id: session.userId,
          role: session.role,
          maskedRef: session.maskedRef,
          email: session.email,
          authProvider: session.authProvider ?? undefined,
          providers: session.signInProvider ? [session.signInProvider] : undefined,
          emailVerified: session.emailVerified,
        }))
      );
    });

    return timer.apply(
      NextResponse.json(
        { profile },
        { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
      )
    );
  } catch (err) {
    return timer.apply(handleRouteError(err));
  }
}

export async function POST(req: Request) {
  const timer = createRouteTimer();
  try {
    const session = await timer.measure("auth", () =>
      requireAuth(req, undefined, { skipEnsureUser: true })
    );
    await timer.measure("ratelimit", () =>
      enforceRateLimit(req, session, "POST:/api/auth/profile")
    );

    const parsed = await parseJsonBody(req, ProfileUpdateSchema);

    const profile = await timer.measure("db", () =>
      ensureProfileFromPost({
        userId: session.userId,
        maskedRef: session.maskedRef,
        email: session.email,
        tokenName: session.tokenName ?? null,
        authProvider: session.authProvider ?? null,
        signInProvider: session.signInProvider ?? null,
        emailVerified: session.emailVerified,
        fullName: parsed.fullName,
        mobile: parsed.mobile,
        preferredLang: parsed.preferredLang,
        userCategory: parsed.userCategory,
        personaRef: parsed.personaRef,
      })
    );

    return timer.apply(
      NextResponse.json(
        { profile },
        { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
      )
    );
  } catch (err) {
    return timer.apply(handleRouteError(err));
  }
}

export async function PATCH(req: Request) {
  const timer = createRouteTimer();
  try {
    const session = await timer.measure("auth", () =>
      requireAuth(req, undefined, { skipEnsureUser: true })
    );
    await timer.measure("ratelimit", () =>
      enforceRateLimit(req, session, "PATCH:/api/auth/profile")
    );

    const parsed = await parseJsonBody(req, ProfileUpdateSchema);

    const patch: {
      fullName?: string | null;
      mobile?: string | null;
      preferredLang?: Lang;
      userCategory?: string | null;
      personaRef?: string | null;
    } = {};

    if (parsed.fullName !== undefined) patch.fullName = parsed.fullName;
    if (parsed.mobile !== undefined) patch.mobile = parsed.mobile;
    if (parsed.preferredLang !== undefined) patch.preferredLang = parsed.preferredLang;
    if (parsed.userCategory !== undefined) patch.userCategory = parsed.userCategory;
    if (parsed.personaRef !== undefined) patch.personaRef = parsed.personaRef;

    const profile = await timer.measure("db", () =>
      updateUserProfile(session.userId, patch)
    );
    return timer.apply(
      NextResponse.json(
        { profile },
        { status: 200, headers: PRIVATE_NO_STORE_HEADERS }
      )
    );
  } catch (err) {
    return timer.apply(handleRouteError(err));
  }
}
