import type { SessionState } from "./types";

/**
 * In-memory session store. No DB — state resets on server restart (fine for a
 * demo, per project_plan.md §4). Keyed by a sessionId the browser persists in
 * localStorage.
 *
 * NOTE: module-level state persists across requests in the Next dev server,
 * which is exactly what the pause/resume Playwright takeover relies on.
 */
const sessions = new Map<string, SessionState>();

export function freshState(): SessionState {
  return {
    stage: "gathering",
    scenarioId: null,
    jurisdictionState: null,
    fields: {},
    history: [],
    automation: { status: "idle", message: null, stepIndex: 0 },
  };
}

export function getSession(sessionId: string): SessionState {
  let s = sessions.get(sessionId);
  if (!s) {
    s = freshState();
    sessions.set(sessionId, s);
  }
  return s;
}

export function saveSession(sessionId: string, state: SessionState): void {
  sessions.set(sessionId, state);
}

export function resetSession(sessionId: string): void {
  sessions.set(sessionId, freshState());
}
