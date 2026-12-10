import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle, type NeonDatabase } from "drizzle-orm/neon-serverless";
import * as schema from "@/db/schema";

export type DbClient = NeonDatabase<typeof schema>;

declare global {
  // eslint-disable-next-line no-var
  var __creditsetuPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __creditsetuDb: DbClient | undefined;
}

export function isPostgresConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}

export function isDemoMode(): boolean {
  return process.env.DEMO_MODE === "true";
}

export function getDbClient(): DbClient {
  if (!isPostgresConfigured()) {
    throw new Error("DATABASE_URL is not configured");
  }

  if (!globalThis.__creditsetuDb) {
    // Allow serverless/Node WebSocket usage cleanly when ws is available if needed
    neonConfig.fetchConnectionCache = true;
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    globalThis.__creditsetuPool = pool;
    globalThis.__creditsetuDb = drizzle(pool, { schema });
  }

  return globalThis.__creditsetuDb;
}

export async function pingPostgres(): Promise<boolean> {
  if (!isPostgresConfigured()) {
    return false;
  }
  try {
    const pool = globalThis.__creditsetuPool ?? new Pool({ connectionString: process.env.DATABASE_URL });
    if (!globalThis.__creditsetuPool) {
      globalThis.__creditsetuPool = pool;
    }
    await pool.query("SELECT 1");
    return true;
  } catch {
    return false;
  }
}
