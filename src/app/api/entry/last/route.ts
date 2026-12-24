import type { NextRequest } from "next/server";
import { lastEntry } from "@/features/entry/last";
import { respond } from "@/features/entry/route-guard";

export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  return respond(async (client) => ({
    last: await lastEntry(
      client,
      params.get("payee") ?? "",
      params.get("type") === "deposit",
    ),
  }));
}
