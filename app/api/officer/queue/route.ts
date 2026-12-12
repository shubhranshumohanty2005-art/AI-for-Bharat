import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteTimer, requireAuth } from "@/lib/auth/session";
import {
  PRIVATE_NO_STORE_HEADERS,
  enforceRateLimit,
  handleRouteError,
} from "@/lib/api/middleware";
import {
  listOfficerQueue,
  type OfficerQueueFilter,
  type OfficerQueueSort,
} from "@/lib/db/store";

export const runtime = "nodejs";
export const preferredRegion = "bom1";

const QueueQuerySchema = z.object({
  filter: z
    .enum([
      "all",
      "needs_human",
      "pending",
      "approved",
      "rejected",
      "info_requested",
      "sla_overdue",
    ])
    .optional()
    .default("all"),
  sort: z.enum(["priority", "age"]).optional().default("priority"),
});

export async function GET(req: Request) {
  const timer = createRouteTimer();
  try {
    const session = await timer.measure("auth", () =>
      requireAuth(req, ["officer", "admin"])
    );
    await timer.measure("ratelimit", () =>
      enforceRateLimit(req, session, "GET:/api/officer/queue")
    );

    const url = new URL(req.url);
    const parsed = QueueQuerySchema.safeParse({
      filter: url.searchParams.get("filter") ?? undefined,
      sort: url.searchParams.get("sort") ?? undefined,
    });
    if (!parsed.success) {
      throw parsed.error;
    }

    const data = await timer.measure("db", () =>
      listOfficerQueue({
        filter: parsed.data.filter as OfficerQueueFilter,
        sort: parsed.data.sort as OfficerQueueSort,
      })
    );

    return timer.apply(
      NextResponse.json(data, {
        status: 200,
        headers: PRIVATE_NO_STORE_HEADERS,
      })
    );
  } catch (err) {
    return timer.apply(handleRouteError(err));
  }
}
