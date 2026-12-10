import { NextResponse } from "next/server";
import { getAiHealthState } from "@/lib/ai/router";
import { checkStoreHealth } from "@/lib/db/store";

export const runtime = "nodejs";

export async function GET() {
  const db = await checkStoreHealth();
  const ai = getAiHealthState();

  return NextResponse.json(
    {
      ok: db.ok,
      env: process.env.APP_ENV ?? process.env.NODE_ENV ?? "development",
      demoMode: process.env.DEMO_MODE === "true",
      db,
      ai,
    },
    { status: 200 }
  );
}
