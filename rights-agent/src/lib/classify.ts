import { anthropic, MODEL } from "./anthropic";
import { scenarioCatalogue } from "./kb";
import type { ChatTurn, ScenarioId } from "./types";

/**
 * Step 1 — Classify + extract (Haiku, forced tool-use). See project_plan.md §5.
 * The model MUST answer via the `record_situation_analysis` tool, so we get
 * structured data instead of free text to parse.
 */

export type SituationAnalysis = {
  scenario_id: ScenarioId | null;
  confidence: "high" | "medium" | "low";
  jurisdiction_state: string | null;
  extracted_fields: Record<string, string>;
  missing_required_fields: string[];
  clarifying_question: string | null;
};

const TOOL = {
  name: "record_situation_analysis",
  description:
    "Identify the applicable civic-rights scenario from the user's message and extract any concrete field values already present (names, amounts, dates, the user's Indian state, etc.).",
  input_schema: {
    type: "object" as const,
    properties: {
      scenario_id: {
        type: ["string", "null"],
        enum: ["tenant_deposit", "consumer_complaint", "wage_labor", null],
        description: "Best-matching scenario, or null if none clearly matches.",
      },
      confidence: { type: "string", enum: ["high", "medium", "low"] },
      jurisdiction_state: {
        type: ["string", "null"],
        description:
          "The Indian state/UT the user mentions (needed to resolve the correct forum), or null if not yet stated.",
      },
      extracted_fields: {
        type: "object",
        description:
          "Map of field name -> value the user already supplied (e.g. deposit_amount, landlord_name, move_out_date). Only include values actually stated.",
        additionalProperties: { type: "string" },
      },
      missing_required_fields: {
        type: "array",
        items: { type: "string" },
        description: "Required fields for the scenario not yet provided.",
      },
      clarifying_question: {
        type: ["string", "null"],
        description:
          "If confidence is low/medium or scenario is null, ONE friendly clarifying question to ask next (or the single most useful next question). Null if not needed.",
      },
    },
    required: ["scenario_id", "confidence"],
  },
};

function catalogueText(): string {
  return scenarioCatalogue()
    .map(
      (s) =>
        `- ${s.scenario_id} (${s.display_name}); keywords: ${s.trigger_keywords.join(", ")}`
    )
    .join("\n");
}

const SYSTEM = `You are the classification component of an Indian "Know Your Rights" civic-help agent.
Your ONLY job is to identify which scenario the user's problem falls under and extract any concrete facts they have already given.

Available scenarios:
${catalogueText()}

Rules:
- Choose a scenario only if the message reasonably matches it. If it clearly matches none of these (e.g. a criminal-law or unrelated question), set scenario_id to null and confidence "low", and put a clarifying question OR a note that it may be out of scope.
- Note the user's Indian state if mentioned (jurisdiction_state) — forums are state-dependent.
- Extract only values the user actually stated; never invent facts.
- Ask at most ONE clarifying question at a time. Keep it short and human.
Always respond by calling record_situation_analysis.`;

export async function classify(
  history: ChatTurn[],
  knownFields: Record<string, string>
): Promise<SituationAnalysis> {
  const messages = history.map((h) => ({
    role: h.role,
    content: h.content,
  }));

  const context =
    Object.keys(knownFields).length > 0
      ? `\n\n(Fields already collected this session: ${JSON.stringify(knownFields)})`
      : "";

  const res = await anthropic.messages.create({
    model: MODEL.HAIKU,
    max_tokens: 700,
    system: SYSTEM + context,
    tools: [TOOL],
    tool_choice: { type: "tool", name: TOOL.name },
    messages: messages as never,
  });

  const toolUse = res.content.find((b) => b.type === "tool_use");
  if (!toolUse || toolUse.type !== "tool_use") {
    return {
      scenario_id: null,
      confidence: "low",
      jurisdiction_state: null,
      extracted_fields: {},
      missing_required_fields: [],
      clarifying_question:
        "Could you tell me a bit more about your situation so I can point you to the right help?",
    };
  }

  const input = toolUse.input as Partial<SituationAnalysis>;
  return {
    scenario_id: input.scenario_id ?? null,
    confidence: input.confidence ?? "low",
    jurisdiction_state: input.jurisdiction_state ?? null,
    extracted_fields: input.extracted_fields ?? {},
    missing_required_fields: input.missing_required_fields ?? [],
    clarifying_question: input.clarifying_question ?? null,
  };
}
