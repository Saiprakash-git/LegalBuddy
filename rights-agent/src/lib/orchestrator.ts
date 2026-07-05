import { classify } from "./classify";
import { explain } from "./explain";
import { collectFields, nextMissingField } from "./collect";
import { renderDraft, actionMeta } from "./draft";
import { loadScenario } from "./kb";
import { getSession, saveSession } from "./session";
import { startAutomation } from "./automation/consumerFiller";
import type { ChatResponse, ScenarioId, SessionState } from "./types";

export const TAKE_ACTION_SIGNAL = "__TAKE_ACTION__";

function base(state: SessionState): ChatResponse {
  return {
    reply: "",
    stage: state.stage,
    scenarioId: state.scenarioId,
    canTakeAction: false,
    draft: null,
    actionMeta: null,
    automation: null,
  };
}

/** Main state machine. See project_plan.md §5. */
export async function handleTurn(
  sessionId: string,
  message: string
): Promise<ChatResponse> {
  const state = getSession(sessionId);
  const isTakeAction = message.trim() === TAKE_ACTION_SIGNAL;

  if (!isTakeAction) {
    state.history.push({ role: "user", content: message });
  }

  let res: ChatResponse;

  // ---- Take-action transition (from `explained`) ----
  if (isTakeAction && state.stage === "explained" && state.scenarioId) {
    state.stage = "collecting_fields";
    res = await runFieldCollection(sessionId, state);
  }
  // ---- Gathering: classify + clarify, then explain ----
  else if (state.stage === "gathering") {
    res = await runGathering(state);
  }
  // ---- Explained: answer follow-ups (still grounded), stay put ----
  else if (state.stage === "explained" && state.scenarioId) {
    const scenario = loadScenario(state.scenarioId);
    const reply = await explain(scenario, state.jurisdictionState, state.history);
    res = { ...base(state), reply, canTakeAction: true };
  }
  // ---- Collecting fields ----
  else if (state.stage === "collecting_fields" && state.scenarioId) {
    res = await runFieldCollection(sessionId, state);
  }
  // ---- Ready: allow grounded follow-ups ----
  else if (state.stage === "ready" && state.scenarioId) {
    const scenario = loadScenario(state.scenarioId);
    const reply = await explain(scenario, state.jurisdictionState, state.history);
    res = { ...base(state), reply };
  }
  // ---- Fallback ----
  else {
    res = await runGathering(state);
  }

  if (res.reply) state.history.push({ role: "assistant", content: res.reply });
  saveSession(sessionId, state);
  return res;
}

async function runGathering(state: SessionState): Promise<ChatResponse> {
  const analysis = await classify(state.history, state.fields);

  if (analysis.jurisdiction_state) state.jurisdictionState = analysis.jurisdiction_state;
  Object.assign(state.fields, analysis.extracted_fields);

  const confident = analysis.confidence === "high" && !!analysis.scenario_id;

  if (!confident) {
    const reply =
      analysis.clarifying_question ??
      "I want to make sure I point you to the right help. Could you tell me a bit more about what happened?";
    return { ...base(state), reply };
  }

  // Confident -> explain.
  state.scenarioId = analysis.scenario_id as ScenarioId;
  state.stage = "explained";
  const scenario = loadScenario(state.scenarioId);
  const reply = await explain(scenario, state.jurisdictionState, state.history);
  return { ...base(state), stage: "explained", scenarioId: state.scenarioId, reply, canTakeAction: true };
}

async function runFieldCollection(sessionId: string, state: SessionState): Promise<ChatResponse> {
  const scenario = loadScenario(state.scenarioId as ScenarioId);

  // Extract any new field values from the conversation.
  const extracted = await collectFields(scenario, state.history);
  Object.assign(state.fields, extracted);

  const missing = nextMissingField(scenario, state.fields);

  if (missing) {
    const collectedCount = scenario.required_fields_for_filing.filter(
      (f) => state.fields[f.field]
    ).length;
    const total = scenario.required_fields_for_filing.length;
    const reply = `Thanks. (${collectedCount}/${total} details collected.) ${missing.prompt}?`;
    return { ...base(state), stage: "collecting_fields", scenarioId: state.scenarioId, reply };
  }

  // All fields collected -> resolve (Step 4).
  return await resolve(sessionId, state, scenario);
}

async function resolve(
  sessionId: string,
  state: SessionState,
  scenario: ReturnType<typeof loadScenario>
): Promise<ChatResponse> {
  state.stage = "ready";

  // Consumer complaint -> live e-Jagriti automation with human takeover.
  if (scenario.automation_supported && state.scenarioId === "consumer_complaint") {
    const result = await startAutomation(sessionId, state.fields);
    state.automation = { status: result.status, message: result.message, stepIndex: 0 };

    if (result.status === "fallback") {
      // Automation couldn't start -> Level-1 draft fallback.
      const draft = renderDraft(scenario, state.fields);
      return {
        ...base(state),
        stage: "ready",
        scenarioId: state.scenarioId,
        reply: result.message,
        draft,
        actionMeta: actionMeta(scenario),
      };
    }

    return {
      ...base(state),
      stage: "ready",
      scenarioId: state.scenarioId,
      reply:
        "I've opened the e-Jagriti portal in a browser window and started filling your complaint. " +
        result.message,
      automation: { status: result.status, message: result.message },
      actionMeta: actionMeta(scenario),
    };
  }

  // Everything else -> Level-1 ready-to-file draft.
  const draft = renderDraft(scenario, state.fields);
  return {
    ...base(state),
    stage: "ready",
    scenarioId: state.scenarioId,
    reply:
      "Here's your ready-to-file draft with your details filled in. Review it, then use the portal / helpline and documents list below to file it.",
    draft,
    actionMeta: actionMeta(scenario),
  };
}
