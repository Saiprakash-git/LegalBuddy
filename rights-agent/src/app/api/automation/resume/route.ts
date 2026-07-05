import { NextResponse } from "next/server";
import { resumeAutomation } from "@/lib/automation/consumerFiller";
import { getSession, saveSession } from "@/lib/session";

export const runtime = "nodejs";

/** Resume a paused e-Jagriti takeover after the human completed a step. */
export async function POST(req: Request) {
  try {
    const { sessionId } = await req.json();
    if (!sessionId) {
      return NextResponse.json({ error: "sessionId is required" }, { status: 400 });
    }
    const result = await resumeAutomation(sessionId);

    const state = getSession(sessionId);
    state.automation = { status: result.status, message: result.message, stepIndex: state.automation.stepIndex };
    const assistantLine =
      result.status === "ready_to_submit"
        ? result.message
        : `Continuing… ${result.message}`;
    state.history.push({ role: "assistant", content: assistantLine });
    saveSession(sessionId, state);

    return NextResponse.json({
      reply: assistantLine,
      automation: { status: result.status, message: result.message },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unexpected server error";
    console.error("[/api/automation/resume]", err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
