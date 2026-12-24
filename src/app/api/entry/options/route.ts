import { loadEntryOptions } from "@/features/entry/server";
import { respond } from "@/features/entry/route-guard";

export const dynamic = "force-dynamic";

export function GET() {
  return respond(loadEntryOptions);
}
