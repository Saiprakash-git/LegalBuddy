/** Shared types for the Know Your Rights agent. See project_plan.md §5. */

export type Stage =
  | "gathering"
  | "explained"
  | "collecting_fields"
  | "ready";

export type ScenarioId =
  | "tenant_deposit"
  | "consumer_complaint"
  | "wage_labor";

export type ChatTurn = { role: "user" | "assistant"; content: string };

export type AutomationStatus =
  | "idle"
  | "running"
  | "paused"
  | "ready_to_submit"
  | "fallback"
  | "error";

export type SessionState = {
  stage: Stage;
  scenarioId: ScenarioId | null;
  jurisdictionState: string | null; // Indian state, for forum resolution
  fields: Record<string, string>;
  history: ChatTurn[];
  automation: {
    status: AutomationStatus;
    message: string | null;
    stepIndex: number; // pointer into portal_field_map steps
  };
};

/** KB schema (see project_plan.md §6 / PROJECT_SPEC.md §5). */
export type ApplicableLaw = {
  act: string;
  section: string;
  summary: string;
  source?: string; // verifying URL
};

export type Forum = {
  name: string;
  portal_url: string;
  phone: string;
  cost: string;
  typical_timeline: string;
  state_note?: string;
};

export type RequiredField = {
  field: string;
  prompt: string;
};

export type Scenario = {
  scenario_id: ScenarioId;
  display_name: string;
  trigger_keywords: string[];
  applicable_law: ApplicableLaw[];
  forum: Forum;
  required_documents: string[];
  required_fields_for_filing: RequiredField[];
  draft_template: string;
  automation_supported: boolean;
  disclaimer?: string;
};

/** Shape returned by the /api/chat endpoint (project_plan.md §4). */
export type ChatResponse = {
  reply: string;
  stage: Stage;
  scenarioId: ScenarioId | null;
  canTakeAction: boolean;
  draft: string | null;
  actionMeta: {
    portalUrl: string;
    phone: string;
    requiredDocuments: string[];
  } | null;
  automation: {
    status: AutomationStatus;
    message: string | null;
  } | null;
};
