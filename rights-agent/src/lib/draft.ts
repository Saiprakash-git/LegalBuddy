import type { Scenario } from "./types";

/**
 * Step 4 (Level 1) — Resolve by pure string substitution. NO model call, so it
 * is deterministic and reliable. See project_plan.md §5.
 * Replaces {{field}} placeholders in draft_template with collected values;
 * anything still missing is left as a clear [TO FILL: field] marker.
 */
export function renderDraft(
  scenario: Scenario,
  fields: Record<string, string>
): string {
  return scenario.draft_template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_m, key) => {
    const v = fields[key];
    return v && v.trim() ? v.trim() : `[TO FILL: ${key}]`;
  });
}

/** Action metadata handed to the frontend alongside a Level-1 draft. */
export function actionMeta(scenario: Scenario) {
  return {
    portalUrl: scenario.forum.portal_url,
    phone: scenario.forum.phone,
    requiredDocuments: scenario.required_documents,
  };
}
