import { NextResponse } from "next/server";
import { getAiHealthState } from "@/lib/ai/router";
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

export async function GET() {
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

  const missingEnv = vercelRuntime ? getMissingProductionEnvVars() : [];
  if (missingEnv.length > 0) {
    const cache = await getCacheHealth();
    return NextResponse.json(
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
    );
  }

  const [db, cache, authOk] = await Promise.all([
    checkStoreHealth(),
    getCacheHealth(),
    (async () => {
      try {
        await getAdminAuth().listUsers(1);
        return true;
      } catch {
        return false;
      }
    })(),
  ]);

  return NextResponse.json(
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
  );
}
