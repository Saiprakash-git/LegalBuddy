import { anthropic, MODEL } from "./anthropic";
import { explainSystemPrompt } from "./prompts";
import type { ChatTurn, Scenario } from "./types";

/**
 * Step 2 — Explain (Sonnet, grounded). The matched scenario JSON is the only
 * source of legal facts. Returns free-text explanation. See project_plan.md §5.
 */
export async function explain(
  scenario: Scenario,
  jurisdictionState: string | null,
  history: ChatTurn[]
): Promise<string> {
  const messages = history.map((h) => ({ role: h.role, content: h.content }));

  const res = await anthropic.messages.create({
    model: MODEL.SONNET,
    max_tokens: 1100,
    system: explainSystemPrompt(scenario, jurisdictionState),
    messages: messages as never,
  });

  const text = res.content
    .filter((b) => b.type === "text")
    .map((b) => (b.type === "text" ? b.text : ""))
    .join("\n")
    .trim();

  return text || "I'm sorry — I couldn't put together an explanation just now. Could you restate your situation?";
}
