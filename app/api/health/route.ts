import { NextResponse } from "next/server";
import { getAiHealthState } from "@/lib/ai/router";
import { createRouteTimer } from "@/lib/auth/session";
import { getCacheHealth } from "@/lib/cache";
import { checkStoreHealth, getStoreMode } from "@/lib/db/store";
import {
  getAdminAuth,
  getFirebaseProjectId,
  getMissingProductionEnvVars,
  isEmulatorMode,
  isVercelRuntime,
} from "@/lib/firebase/admin";

export const runtime = "nodejs";
export const preferredRegion = "bom1";

function resolveRuntimeEnv(): string {
  if (isVercelRuntime()) {
    return process.env.VERCEL_ENV?.trim() === "preview"
      ? "preview"
      : "production";
  }
  if (process.env.NODE_ENV === "production") {
    return "production";
  }
  return process.env.APP_ENV?.trim() || process.env.NODE_ENV || "development";
}

export async function GET(req?: Request) {
  const timer = createRouteTimer();
  const vercelRuntime = isVercelRuntime();
  const emulator = isEmulatorMode();
  const env = resolveRuntimeEnv();
  const authDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() || null;
  const projectId = getFirebaseProjectId();
  const commit =
    process.env.VERCEL_GIT_COMMIT_SHA?.trim() ||
    process.env.GITHUB_SHA?.trim() ||
    null;
  const ai = getAiHealthState();
  const deep = req ? new URL(req.url).searchParams.get("deep") === "1" : false;

  const missingEnv = vercelRuntime ? getMissingProductionEnvVars() : [];
  if (missingEnv.length > 0) {
    const cache = await timer.measure("cache", () => getCacheHealth());
    return timer.apply(
      NextResponse.json(
        {
          ok: false,
          env,
          emulator: false,
          authDomain,
          projectId,
          commit,
          missingEnv,
          db: { ok: false, mode: getStoreMode() },
          auth: { ok: false },
          ai,
          cache,
        },
        {
          status: 200,
          headers: { "Cache-Control": "private, no-store" },
        }
      )
    );
  }

  const [db, cache, authOk] = await Promise.all([
    timer.measure("db", () => checkStoreHealth()),
    timer.measure("cache", () => getCacheHealth()),
    timer.measure("auth", async () => {
      try {
        const adminAuth = getAdminAuth();
        if (deep) {
          await adminAuth.listUsers(1);
        }
        return Boolean(adminAuth);
      } catch {
        return false;
      }
    }),
  ]);

  return timer.apply(
    NextResponse.json(
      {
        ok: db.ok && authOk,
        env,
        emulator,
        authDomain,
        projectId,
        commit,
        missingEnv: [],
        db,
        auth: { ok: authOk },
        ai,
        cache,
      },
      {
        status: 200,
        headers: { "Cache-Control": "private, no-store" },
      }
    )
  );
}
