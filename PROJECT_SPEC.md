Project: Civil Rights & Entitlements Agent ("Know Your Rights")
1. What this is
A conversational agent that lets an ordinary person describe a real-life problem
in plain language, tells them the specific legal right/provision that applies
(with citation), tells them which forum/authority handles it, and then optionally
helps them take action — either by generating a ready-to-file draft, or, for one
flagship scenario, by auto-filling the actual government portal and stopping at
the review/CAPTCHA step for the human to submit.
This is NOT a general legal-advice chatbot answering from open-ended model
knowledge. Its core value (its "moat") is a curated, verified knowledge base of
real Acts/sections/forums/procedures that grounds every answer, so it's accurate
instead of merely plausible-sounding.
Hackathon theme fit: Domain Expert Agent + AI for Social Good.
2. Non-negotiable design principles
Ground every legal claim in the knowledge base, not the model's general
training knowledge. If the KB doesn't cover something, the agent says so
rather than guessing.
Human always confirms before anything is submitted. The agent may fill a
form completely, but a human clicks the final submit button. Never fully
autonomous submission.
Live browser automation is scoped to portals we have explicitly mapped
ahead of time (start with exactly one: the consumer complaint portal,
e-daakhil). Do not attempt to generalize live browsing/filling to arbitrary,
unmapped sites — that's a reliability and correctness risk, not a feature.
Reference data (URLs, phone numbers, procedures) can cover many scenarios,
because that's just accurate static content, researched and verified once,
not live guessing.
Always disclose it's not a substitute for a lawyer for anything beyond
the scoped scenarios, and encourage professional legal help for complex or
high-stakes situations.
3. Scope for this build (in priority order)
Tier 1 — must have, build first
Tenant security deposit disputes
Consumer complaints (defective goods/services, refund denial, etc.)
Wage/labor issues (unpaid wages, illegal termination, no notice)
Tier 2 — add if time remains (knowledge-base only, no automation)
Police interaction rights (arrest, FIR, rights during detention)
RTI (Right to Information) filing
Domestic violence / residence rights
Government scheme eligibility (pick 1-2 well-known schemes)
Live automation (Level 2)
Only for consumer complaints via e-daakhil. Everything else is Level 1
(explain + generate ready-to-file draft with correct pre-filled values).
4. Conversation flow
```
1. User describes situation in their own words (free text)
2. Agent asks clarifying questions (only what's needed to identify the
   scenario and gather required fields — avoid interrogating the user with
   everything up front)
3. Agent identifies: applicable scenario -> relevant law/section -> forum
4. Agent explains the solution:
   - What law/right applies (cite Act + section)
   - Which forum/authority handles it
   - What the process looks like
   - Rough timeline / cost if known
5. Agent offers a "Take action" option
6. If accepted:
   a. Agent collects the specific fields required for that scenario/form
      (via conversation, not a giant form dump)
   b. If scenario == consumer complaint (e-daakhil):
      -> Launch browser automation, fill every field, stop at review/CAPTCHA
      -> Tell user: "Everything is filled in — review and click submit"
   c. Else:
      -> Generate a ready-to-file draft (formatted complaint/letter/RTI text)
         with the user's specific facts already inserted
      -> Provide: exact portal URL, phone number, required documents list,
         and step-by-step manual instructions
```
5. Knowledge base structure
Store as structured JSON, one file per scenario, e.g. `kb/tenant_deposit.json`:
```json
{
  "scenario_id": "tenant_deposit",
  "display_name": "Tenant security deposit dispute",
  "trigger_keywords": ["deposit", "landlord", "rent", "advance not returned"],
  "applicable_law": [
    {
      "act": "Model Tenancy Act / State Rent Control Act (varies by state)",
      "section": "<verified section reference>",
      "summary": "Plain-language summary of what this section guarantees"
    }
  ],
  "forum": {
    "name": "Rent Authority / Consumer Forum (state-dependent)",
    "portal_url": "<verified URL>",
    "phone": "<verified helpline if available>",
    "cost": "e.g. free / nominal fee",
    "typical_timeline": "e.g. 30-90 days"
  },
  "required_documents": ["Rental agreement", "Proof of deposit payment", "Communication with landlord"],
  "required_fields_for_filing": [
    {"field": "tenant_name", "prompt": "Your full name"},
    {"field": "landlord_name", "prompt": "Landlord's full name"},
    {"field": "deposit_amount", "prompt": "Deposit amount paid"},
    {"field": "move_out_date", "prompt": "Date you vacated the property"},
    {"field": "amount_withheld", "prompt": "Amount withheld/not returned"}
  ],
  "draft_template": "Formal letter/complaint template with {{field}} placeholders",
  "automation_supported": false
}
```
Do the same for `consumer_complaint.json` (with `"automation_supported": true`
and an additional `portal_field_map` described in section 7) and
`wage_labor.json`.
Action item for you (the domain expert): fill in the real Act names,
section numbers, and verified portal URLs/phone numbers for each scenario.
This is the actual moat — get this right before anything else.
6. System prompt design (for the conversational/reasoning layer)
Key instructions to encode:
Only answer from the loaded knowledge base for the identified scenario.
Always cite the specific Act and section when stating a right.
If the situation doesn't match any scenario in the KB, say so plainly and
suggest contacting a lawyer or legal aid clinic — do not improvise legal
advice outside the KB.
Ask clarifying questions one or two at a time, not a long interrogation.
Once enough info is gathered, produce a structured "explanation" object:
`{ applicable_law, forum, steps, estimated_timeline, citations }`
Offer "Take action" explicitly; do not auto-proceed without the user opting in.
When collecting fields for filing, ask conversationally, mapping answers to
the `required_fields_for_filing` schema for that scenario.
Never claim an action was submitted. Always frame the end state as
"ready for you to review and submit."
7. Automation layer (e-daakhil only, Level 2)
Use Playwright (Python or Node), not a general vision-based browsing
agent — reliability matters more than generality here.
Map the e-daakhil consumer complaint form fields once, ahead of time:
create a `portal_field_map.json` like:
```json
  {
    "portal": "edaakhil",
    "start_url": "<verified e-daakhil complaint URL>",
    "steps": [
      { "action": "click", "selector": "#new-complaint-btn" },
      { "action": "fill", "selector": "#complainant-name", "field": "tenant_name" },
      { "action": "fill", "selector": "#complaint-details", "field": "complaint_text" }
    ],
    "stop_before": "final submit button / CAPTCHA step"
  }
  ```
The automation script reads the user's collected field values, walks through
`steps`, and stops deliberately before the final submit action — leave the
browser window open/visible so the human can inspect and click submit.
Wrap this in try/catch: if the portal has changed or a selector fails,
gracefully fall back to Level 1 (generate the draft + manual instructions)
rather than crashing the demo.
8. Non-goal for this build (explicitly out of scope)
Do NOT build a generalized "browse to any unmapped site and figure out the
form live" capability. It's unreliable and risks citing/using wrong sites.
If there's spare time at the very end, this can be an optional experimental
stretch goal, clearly labeled as "best effort, unverified" in the demo —
not part of the core pitch.
Do NOT attempt to bypass CAPTCHAs or automate final submission.
9. Tech stack (concrete pick, not just options)
Given solo + ~5-6 hrs, optimize for one language, one repo, minimal moving
parts — every extra framework/service is time you don't have.
Framework: Next.js (App Router). One project gives you the chat
frontend (React) and the backend (API routes) in the same repo, same
language, same `npm run dev`. No separate backend service to stand up.
Agent calls: `@anthropic-ai/sdk` (Node), reading `ANTHROPIC_API_KEY`
from `.env.local`.
Model choice — use two models, not one:
`claude-haiku-4-5-20251001` for structured/deterministic steps: scenario
classification, field extraction from user messages. Fast and cheap —
you'll call this many times per conversation turn.
`claude-sonnet-5` for the steps that need quality writing and careful
grounding: explaining the right/forum, generating the ready-to-file
draft text. This is where citation accuracy and tone matter.
This split also stretches your hackathon credits further and keeps the
chat feeling responsive.
State: no database. An in-memory `Map<sessionId, SessionState>` on the
server is enough for a demo — state resets on server restart, which is
fine for a hackathon.
Knowledge base: flat JSON files under `/kb`, loaded directly (no vector
DB needed at 3-7 scenarios — see orchestration pattern in section 13 for
how scenario selection actually works).
Styling: Tailwind (ships with Next.js by default) for a fast, clean
chat UI without hand-rolling CSS.
Automation: `playwright` (Node — same language as the rest of the
stack), run as a server-side function triggered only for
`scenario_id === "consumer_complaint"`.
Install list to get started:
```bash
npx create-next-app@latest rights-agent --typescript --tailwind --app
cd rights-agent
npm install @anthropic-ai/sdk playwright
npx playwright install chromium
```
10. Suggested file structure
```
/backend
  server.js (or app.py)
  /kb
    tenant_deposit.json
    consumer_complaint.json
    wage_labor.json
    portal_field_map_edaakhil.json
  /agent
    system_prompt.md
    scenario_classifier.js
  /automation
    edaakhil_filler.js (Playwright script)
/frontend
  index.html / App.jsx
  chat UI components
.env (ANTHROPIC_API_KEY=...)
```
11. Build order (rough hour-by-hour for ~5-6 hrs solo)
Time	Task
0:00-0:45	Fill in KB JSON for the 3 Tier-1 scenarios with real, verified Acts/sections/forums/URLs
0:45-1:00	Write system prompt grounding responses strictly in the KB
1:00-2:00	Build backend: scenario classification + clarifying-question loop + explanation output
2:00-2:45	Build draft-generation (Level 1) for all 3 scenarios
2:45-3:30	Build chat frontend, wire up to backend, test full explain-only flow
3:30-4:30	Build Playwright automation for e-daakhil, mapped field-by-field, stop-before-submit
4:30-5:15	End-to-end test with 4-5 realistic scenarios per Tier-1 case; fix gaps
5:15-6:00	Polish UI, prepare demo narrative, add Tier-2 scenarios if time allows
12. Test scenarios to validate before demo
"My landlord isn't returning my ₹20,000 deposit after I moved out 2 months
ago" -> should identify tenant_deposit, explain rent authority route, offer
action, generate/automate accordingly.
"I bought a phone online and it arrived broken, the seller won't refund me"
-> consumer_complaint -> should reach the e-daakhil automation flow.
"My company didn't pay my last month's salary after I resigned" ->
wage_labor -> should generate labor complaint draft + correct labor
commissioner contact info.
One deliberately out-of-scope input (e.g. a criminal law question not in
the KB) -> agent should clearly say it's outside its current scope and
suggest consulting a lawyer, not improvise an answer.
13. Agent orchestration pattern (how the agent is actually built)
Don't build this as one giant system prompt trying to do everything in a
single call. Use a small state machine with a couple of distinct Claude
calls, each doing one job well.
Session state shape
```ts
type SessionState = {
  stage: 'gathering' | 'explained' | 'collecting_fields' | 'ready';
  scenarioId: string | null;
  fields: Record<string, string>;
  history: { role: 'user' | 'assistant'; content: string }[];
};
```
Step 1 — Classify + extract (Haiku, tool use, forced)
Define a tool so the model returns structured data instead of free text you'd
have to parse:
```json
{
  "name": "record_situation_analysis",
  "description": "Identify the applicable scenario and extract any field values already present in the user's message.",
  "input_schema": {
    "type": "object",
    "properties": {
      "scenario_id": { "type": ["string", "null"], "enum": ["tenant_deposit", "consumer_complaint", "wage_labor", null] },
      "confidence": { "type": "string", "enum": ["high", "medium", "low"] },
      "extracted_fields": { "type": "object" },
      "missing_required_fields": { "type": "array", "items": { "type": "string" } },
      "clarifying_question": { "type": ["string", "null"] }
    },
    "required": ["scenario_id", "confidence"]
  }
}
```
Call with `tool_choice: { type: "tool", name: "record_situation_analysis" }` so
the model must respond via the tool — no prompting tricks needed to force
JSON.
`confidence: low` or `scenario_id: null` -> ask the returned
`clarifying_question`, stay in `gathering`.
`confidence: high` and no missing fields -> move to Step 2.
Step 2 — Explain (Sonnet, grounded, free text)
Load the matched scenario's JSON from `/kb` and put its full content directly
into the system prompt as the only source of legal facts. Instruct the model:
"Only state legal facts present in the provided reference material below. If
asked something outside it, say this is outside your current scope and
suggest a lawyer." Return the explanation to the user along with a
"Take action" UI affordance. Move stage to `explained`.
Step 3 — Collect action fields (Haiku, same tool-use pattern)
When the user taps "Take action," walk through
`required_fields_for_filing` from the scenario JSON, reusing the Step 1 tool
pattern to extract values from the user's conversational answers until all
required fields are filled. Stage: `collecting_fields`.
Step 4 — Resolve (no LLM call needed here — pure code)
Once all fields are collected, this step is deterministic string
substitution, not a model call — reliability matters more than cleverness:
If `scenario_id === 'consumer_complaint'` -> call the Playwright automation
function with `fields`, stop before submit, return a status + link/screenshot.
Else -> take `draft_template` from the scenario JSON and replace
`{{field}}` placeholders with the collected values -> return the finished
draft text plus `portal_url`, `phone`, and `required_documents` from the KB.
Why split it this way
Classification/extraction is a narrow, structured task — small model, tool
use, deterministic output, cheap and fast.
Explanation/drafting is where writing quality and grounding matter — bigger
model, free text, but still fenced by "only use the provided reference."
Filling a template with already-known values doesn't need a model call at
all — every call you remove is one less place something can go wrong on
demo day.