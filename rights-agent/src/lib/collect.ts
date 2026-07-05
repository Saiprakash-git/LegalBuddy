import { anthropic, MODEL } from "./anthropic";
import type { ChatTurn, Scenario } from "./types";

/**
 * Step 3 — Collect action fields (Haiku, forced tool-use). Extracts values for
 * the scenario's required_fields_for_filing from the conversation. Pure
 * extraction; the orchestrator decides what is still missing. See project_plan.md §5.
 */
export async function collectFields(
  scenario: Scenario,
  history: ChatTurn[]
): Promise<Record<string, string>> {
  const properties: Record<string, { type: string; description: string }> = {};
  for (const f of scenario.required_fields_for_filing) {
    properties[f.field] = { type: "string", description: f.prompt };
  }

  const tool = {
    name: "record_fields",
    description:
      "Extract only the filing field values the user has EXPLICITLY stated. If the user has not provided a value for a field, OMIT that field entirely — do NOT include it and do NOT use placeholders like '<UNKNOWN>', 'N/A', 'unknown', or empty strings.",
    input_schema: {
      type: "object" as const,
      properties,
    },
  };

  const messages = history.map((h) => ({ role: h.role, content: h.content }));

  const res = await anthropic.messages.create({
    model: MODEL.HAIKU,
    max_tokens: 500,
    system: `You extract structured filing details for a "${scenario.display_name}" case. Only capture values the user actually gave. Never invent values. Respond via the record_fields tool.`,
    tools: [tool],
    tool_choice: { type: "tool", name: tool.name },
    messages: messages as never,
  });

  const toolUse = res.content.find((b) => b.type === "tool_use");
  if (!toolUse || toolUse.type !== "tool_use") return {};

  const out: Record<string, string> = {};
  const input = toolUse.input as Record<string, unknown>;
  for (const key of Object.keys(properties)) {
    const v = input[key];
    if (typeof v === "string" && v.trim() && !isSentinel(v)) out[key] = v.trim();
  }
  return out;
}

/** Placeholder values a model might emit instead of omitting an unknown field. */
const SENTINELS = new Set([
  "<unknown>", "unknown", "n/a", "na", "none", "not provided", "not given",
  "not specified", "not mentioned", "-", "--", "null", "undefined", "tbd",
]);
function isSentinel(v: string): boolean {
  return SENTINELS.has(v.trim().toLowerCase().replace(/[<>]/g, ""));
}

/** First still-missing required field, or null if all collected. */
export function nextMissingField(
  scenario: Scenario,
  fields: Record<string, string>
): { field: string; prompt: string } | null {
  for (const f of scenario.required_fields_for_filing) {
    if (!fields[f.field] || !fields[f.field].trim()) return f;
  }
  return null;
}
