import { chromium, type Browser, type Page } from "playwright";
import { loadConsumerPortalFieldMap, type PortalFieldMap } from "../kb";
import type { AutomationStatus } from "../types";

/**
 * e-Jagriti (consumer complaint) automation with human-in-the-loop takeover.
 * See project_plan.md §7.
 *
 * - Launches a VISIBLE browser and auto-fills every field it can locate.
 * - PAUSES at human-gated steps (login/OTP/upload) and at any field whose
 *   selector it cannot find — asking the user to do that one step in the browser.
 * - Resumes on the user's signal and ALWAYS stops before final submit.
 * - The Browser/Page are kept alive in a module-level Map keyed by sessionId so
 *   they survive across HTTP requests (works in the long-running Next dev server).
 * - Any hard failure falls back to Level 1 (draft) — never crashes the demo.
 */

type Runner = {
  browser: Browser;
  page: Page;
  map: PortalFieldMap;
  stepIndex: number;
  fields: Record<string, string>;
};

const runners = new Map<string, Runner>();

export type AutomationResult = {
  status: AutomationStatus;
  message: string;
};

const HEADLESS = process.env.EDAAKHIL_HEADLESS === "1";

/** Try each candidate selector; fill the first visible match. */
async function tryFill(page: Page, selectors: string[], value: string): Promise<boolean> {
  for (const sel of selectors) {
    try {
      const loc = page.locator(sel).first();
      await loc.waitFor({ state: "visible", timeout: 1500 });
      await loc.fill(value);
      return true;
    } catch {
      // try next candidate
    }
  }
  return false;
}

async function tryClick(page: Page, selectors: string[]): Promise<boolean> {
  for (const sel of selectors) {
    try {
      const loc = page.locator(sel).first();
      await loc.waitFor({ state: "visible", timeout: 1500 });
      await loc.click();
      return true;
    } catch {
      // try next candidate
    }
  }
  return false;
}

/** Advance through steps until a pause/stop condition. */
async function drive(r: Runner): Promise<AutomationResult> {
  const { page, map } = r;
  while (r.stepIndex < map.steps.length) {
    const step = map.steps[r.stepIndex];

    if (step.action === "goto") {
      await page.goto(map.start_url, { waitUntil: "domcontentloaded" });
      r.stepIndex++;
      continue;
    }

    if (step.action === "human" || step.action === "upload") {
      // Wait for the human; do NOT advance (resume() advances past this step).
      return { status: "paused", message: step.label };
    }

    if (step.action === "stop") {
      return { status: "ready_to_submit", message: step.label };
    }

    if (step.action === "fill") {
      const value = step.field ? r.fields[step.field] : undefined;
      if (!value) {
        // Nothing collected for this field — let the human handle it.
        return {
          status: "paused",
          message: `I don't have a value for "${step.label}". Please fill it in the browser, then click Continue.`,
        };
      }
      const ok = await tryFill(page, step.selector ?? [], value);
      if (ok) {
        r.stepIndex++;
        continue;
      }
      return {
        status: "paused",
        message: `I couldn't find the field for "${step.label}" automatically. Please fill it in the browser (value: ${value}), then click Continue.`,
      };
    }

    if (step.action === "click") {
      const ok = await tryClick(page, step.selector ?? []);
      if (ok) {
        r.stepIndex++;
        continue;
      }
      return {
        status: "paused",
        message: `I couldn't find the "${step.label}" control automatically. Please do it in the browser, then click Continue.`,
      };
    }

    // Unknown action — skip.
    r.stepIndex++;
  }
  return { status: "ready_to_submit", message: "All mapped steps are done. Please review and submit yourself." };
}

/** Start (or restart) the automation for a session. */
export async function startAutomation(
  sessionId: string,
  fields: Record<string, string>
): Promise<AutomationResult> {
  try {
    // Close any stale runner for this session.
    await stopAutomation(sessionId);

    const map = loadConsumerPortalFieldMap();
    const browser = await chromium.launch({ headless: HEADLESS });
    const context = await browser.newContext();
    const page = await context.newPage();
    const r: Runner = { browser, page, map, stepIndex: 0, fields };
    runners.set(sessionId, r);
    return await drive(r);
  } catch (err) {
    await stopAutomation(sessionId);
    return {
      status: "fallback",
      message:
        "The live portal automation couldn't start, so I've prepared the ready-to-file draft instead (below). You can file it manually on e-Jagriti.",
    };
  }
}

/** Resume a paused automation (the human just completed the current step). */
export async function resumeAutomation(sessionId: string): Promise<AutomationResult> {
  const r = runners.get(sessionId);
  if (!r) {
    return {
      status: "fallback",
      message: "The browser session has ended. Please use the draft below to file manually.",
    };
  }
  try {
    // The human completed the step we paused on — advance past it.
    if (r.stepIndex < r.map.steps.length) r.stepIndex++;
    return await drive(r);
  } catch (err) {
    return {
      status: "error",
      message:
        "Something went wrong while resuming. Your browser window is still open — you can continue manually from here.",
    };
  }
}

/** Close and forget a session's browser. */
export async function stopAutomation(sessionId: string): Promise<void> {
  const r = runners.get(sessionId);
  if (r) {
    try {
      await r.browser.close();
    } catch {
      // ignore
    }
    runners.delete(sessionId);
  }
}

export function hasActiveAutomation(sessionId: string): boolean {
  return runners.has(sessionId);
}
