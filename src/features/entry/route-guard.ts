import { NextResponse } from "next/server";
import type { ApiClient } from "@/features/transactions/service";
import { NotConnectedError, requireClient } from "./server";

/** Runs a read against Firefly and turns failures into short JSON errors. */
export async function respond(
  read: (client: ApiClient) => Promise<unknown>,
): Promise<NextResponse> {
  try {
    const data = await read(await requireClient());
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const signedOut = error instanceof NotConnectedError;
    return NextResponse.json(
      { error: signedOut ? error.message : "Firefly could not be reached." },
      { status: signedOut ? 401 : 502 },
    );
  }
}
