import { NextResponse } from "next/server";
import { handleTurn } from "@/lib/orchestrator";
import { assertApiKey } from "@/lib/anthropic";

export const runtime = "nodejs"; // Playwright + fs need the Node runtime

export async function POST(req: Request) {
  try {
    assertApiKey();
    const { sessionId, message } = await req.json();
    if (!sessionId || typeof message !== "string") {
      return NextResponse.json(
        { error: "sessionId and message are required" },
        { status: 400 }
      );
    }
    const result = await handleTurn(sessionId, message);
    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unexpected server error";
    console.error("[/api/chat]", err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
