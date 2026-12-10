import { NextResponse } from "next/server";
import { z } from "zod";
import { LANGS, type Lang } from "@/lib/contracts";
import { requireAuth } from "@/lib/auth/session";
import {
  enforceRateLimit,
  handleRouteError,
  parseJsonBody,
} from "@/lib/api/middleware";
import { ensureUser, getUserById, updateUserProfile } from "@/lib/db/store";

export const runtime = "nodejs";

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
  try {
    const session = await requireAuth(req);
    await enforceRateLimit(req, session, "GET:/api/auth/profile");

    const profile =
      (await getUserById(session.userId)) ??
      (await ensureUser({
        id: session.userId,
        role: session.role,
        maskedRef: session.maskedRef,
        email: session.email,
      }));

    return NextResponse.json({ profile }, { status: 200 });
  } catch (err) {
    return handleRouteError(err);
  }
}

async function handleProfileMutation(req: Request, route: string) {
  try {
    const session = await requireAuth(req);
    await enforceRateLimit(req, session, route);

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

    const profile = await updateUserProfile(session.userId, patch);
    return NextResponse.json({ profile }, { status: 200 });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: Request) {
  return handleProfileMutation(req, "POST:/api/auth/profile");
}

export async function PATCH(req: Request) {
  return handleProfileMutation(req, "PATCH:/api/auth/profile");
}
