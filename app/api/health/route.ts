import { NextResponse } from "next/server";
import { getAiHealthState } from "@/lib/ai/router";
import { checkStoreHealth } from "@/lib/db/store";

export const runtime = "nodejs";

function isEmulatorMode(dbMode: string): boolean {
  return (
    dbMode === "firestore-emulator" ||
    process.env.USE_FIREBASE_EMULATOR === "true" ||
    Boolean(process.env.FIRESTORE_EMULATOR_HOST) ||
    Boolean(process.env.FIREBASE_AUTH_EMULATOR_HOST)
  );
}

export async function GET() {
  const db = await checkStoreHealth();
  const ai = getAiHealthState();

  return NextResponse.json(
    {
      ok: db.ok,
      env: process.env.APP_ENV ?? process.env.NODE_ENV ?? "development",
      emulator: isEmulatorMode(db.mode),
      demoMode: false,
      db,
      ai,
    },
    { status: 200 }
  );
}
