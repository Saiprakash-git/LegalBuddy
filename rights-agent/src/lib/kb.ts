import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { Scenario, ScenarioId } from "./types";

/**
 * Loads scenario knowledge-base JSON from /kb (project root). The loaded object
 * is the ONLY source of legal facts handed to the explanation model — see
 * project_plan.md §5 (grounding).
 */
const KB_DIR = join(process.cwd(), "kb");

const FILE_BY_ID: Record<ScenarioId, string> = {
  tenant_deposit: "tenant_deposit.json",
  consumer_complaint: "consumer_complaint.json",
  wage_labor: "wage_labor.json",
};

const cache = new Map<ScenarioId, Scenario>();

export function loadScenario(id: ScenarioId): Scenario {
  const cached = cache.get(id);
  if (cached) return cached;
  const path = join(KB_DIR, FILE_BY_ID[id]);
  if (!existsSync(path)) {
    throw new Error(`KB file missing for scenario "${id}" at ${path}`);
  }
  const scenario = JSON.parse(readFileSync(path, "utf8")) as Scenario;
  cache.set(id, scenario);
  return scenario;
}

export function allScenarioIds(): ScenarioId[] {
  return Object.keys(FILE_BY_ID) as ScenarioId[];
}

/** Compact catalogue (id + display name + keywords) for the classifier prompt. */
export function scenarioCatalogue(): {
  scenario_id: ScenarioId;
  display_name: string;
  trigger_keywords: string[];
}[] {
  return allScenarioIds().map((id) => {
    const s = loadScenario(id);
    return {
      scenario_id: s.scenario_id,
      display_name: s.display_name,
      trigger_keywords: s.trigger_keywords,
    };
  });
}

/** A single step in the consumer-portal (e-Jagriti) field map. */
export type PortalStep = {
  id: string;
  action: "goto" | "click" | "fill" | "human" | "upload" | "stop";
  human: boolean;
  label: string;
  field?: string;
  selector?: string[];
};

export type PortalFieldMap = {
  portal: string;
  start_url: string;
  stop_before: string;
  steps: PortalStep[];
};

/** Read the e-Jagriti (consumer) portal field map used by the automation walker. */
export function loadConsumerPortalFieldMap(): PortalFieldMap {
  const path = join(KB_DIR, "portal_field_map_ejagriti.json");
  if (!existsSync(path)) {
    throw new Error(`Consumer portal field map missing at ${path}`);
  }
  return JSON.parse(readFileSync(path, "utf8")) as PortalFieldMap;
}
