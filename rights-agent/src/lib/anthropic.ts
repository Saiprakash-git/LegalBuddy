import Anthropic from "@anthropic-ai/sdk";

/**
 * Single shared Anthropic client. Reads ANTHROPIC_API_KEY from .env.local.
 * Two-model split (see project_plan.md §4):
 *  - HAIKU  -> classification / field extraction (cheap, fast, forced tool-use)
 *  - SONNET -> explanation / draft generation (quality writing, grounded)
 */
export const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export const MODEL = {
  HAIKU: "claude-haiku-4-5-20251001",
  SONNET: "claude-sonnet-5",
} as const;

export function assertApiKey() {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error(
      "ANTHROPIC_API_KEY is not set. Add it to rights-agent/.env.local and restart `npm run dev`."
    );
  }
}
