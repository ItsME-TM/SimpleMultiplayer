import "server-only";
import { NextResponse } from "next/server";
import { RoomError } from "./roomError";

const GENERIC_ERROR_MESSAGE = "Something went wrong. Please try again.";

export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await request.json();
    if (typeof body === "object" && body !== null) {
      return body as Record<string, unknown>;
    }
  } catch {
    // Fall through to the error below.
  }
  throw new RoomError("Request body must be JSON.", 400);
}

/** Runs a route's work and turns errors into JSON responses with the right status code. */
export async function handleRoute(work: () => Promise<unknown>): Promise<NextResponse> {
  try {
    const result = await work();
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof RoomError) {
      if (error.internalDetail) {
        console.error(`[rooms] ${error.message}`, error.internalDetail);
      }
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    console.error("[rooms] Unexpected error", error);
    return NextResponse.json({ error: GENERIC_ERROR_MESSAGE }, { status: 500 });
  }
}
