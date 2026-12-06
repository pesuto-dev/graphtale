import type { Frame, Locator, Page } from "playwright";
import { chromium } from "playwright";
import { commandChord } from "./captureConfig";
import type { WindowBounds } from "./captureWindow";
import { FLOW_MIN_WIDTH, FLOW_TARGET_WIDTH, flowTooNarrowMessage, flowWidthLog, sashShiftPx } from "./demoLayout";
import { pointerCenter } from "./demoClip";
import type { DemoPlan } from "./demoWorkspace";

const HOLD_EDITOR_MS = 700;
const HOLD_FLOW_MS = 1600;
const HOLD_LINKS_MS = 1400;
const HOLD_NEXT_MS = 900;
const HOLD_SOURCE_MS = 1800;
const POINTER_MS = 180;

export async function connectWorkbench(cdpUrl: string): Promise<Page> {
  const browser = await chromium.connectOverCDP(cdpUrl);
  const page = await waitForWorkbench(browser);
  page.setDefaultTimeout(20_000);
  return page;
}

export async function prepareWorkbench(page: Page): Promise<void> {
  await page.bringToFront();
  await page.locator(".monaco-workbench").waitFor({ timeout: 30_000 });
  await dismissSignIn(page);
  await warmCommand(page);
  await closeChrome(page);
  await runPalette(page, "Close All Editors", "Close All Editors", false);
  await dismissPalette(page);
}

export async function fitWorkbenchWindow(page: Page, size: { width: number; height: number }): Promise<WindowBounds> {
  await page.evaluate(({ width, height }) => {
    window.moveTo(40, 40);
    window.resizeTo(width, height);
  }, size);
  await sleep(200);
  return readWindowBounds(page, size);
}

/** Opens Flow, shows the diagnosis strip and From/Next, then jumps to the source line. */
export async function playDemo(page: Page, plan: DemoPlan): Promise<void> {
  await openSkillFile(page);
  const frame = await openFlow(page);
  await widenFlow(page, frame);
  await showFlow(frame, plan);
  await showConnections(page, frame, plan);
  await jumpToSource(page, frame);
}

async function waitForWorkbench(browser: { contexts: () => { pages: () => Page[] }[] }): Promise<Page> {
  const started = Date.now();
  while (Date.now() - started < 30_000) {
    const page = workbenchPage(browser);
    if (page) return page;
    await sleep(200);
  }
  throw new Error("VS Code workbench was not on the debugging port");
}

function workbenchPage(browser: { contexts: () => { pages: () => Page[] }[] }): Page | undefined {
  const pages = browser.contexts().flatMap((context) => context.pages());
  return pages.find((item) => item.url().includes("workbench"));
}

async function dismissSignIn(page: Page): Promise<void> {
  const skip = page.getByText("Continue without Signing In");
  if (await skip.count() === 0) return;
  await skip.first().click();
  await sleep(500);
}

async function warmCommand(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await page.keyboard.press(commandChord(process.platform, "palette"));
  await page.locator(".quick-input-widget").waitFor({ state: "visible" });
  await page.keyboard.type("Agent Skill Flow", { delay: 20 });
  await page.getByText("Graphtale: Open Agent Skill Flow", { exact: true }).waitFor();
  await dismissPalette(page);
}

async function runPalette(page: Page, query: string, label: string, exact: boolean): Promise<void> {
  await page.keyboard.press("Escape");
  await sleep(120);
  await page.keyboard.press(commandChord(process.platform, "palette"));
  await page.locator(".quick-input-widget").waitFor({ state: "visible" });
  await page.keyboard.type(query, { delay: 28 });
  const item = page.getByText(label, { exact }).first();
  await item.waitFor();
  await pointAndClick(page, item);
}

async function dismissPalette(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  const palette = page.locator(".quick-input-widget");
  if (await palette.isVisible()) {
    await palette.waitFor({ state: "hidden", timeout: 3000 });
  }
}

async function openSkillFile(page: Page): Promise<void> {
  await page.keyboard.press(commandChord(process.platform, "quickOpen"));
  await page.locator(".quick-input-widget").waitFor({ state: "visible" });
  await sleep(200);
  await page.keyboard.type("SKILL.md", { delay: 50 });
  await sleep(300);
  await page.keyboard.press("Enter");
  await page.locator(".editor").first().waitFor();
  await sleep(HOLD_EDITOR_MS);
}

async function closeChrome(page: Page): Promise<void> {
  await runPalette(page, "Close Primary Side Bar", "Close Primary Side Bar", false);
  await dismissPalette(page);
  await closePanelWhenOpen(page);
}

async function closePanelWhenOpen(page: Page): Promise<void> {
  const box = await page.locator(".part.panel").boundingBox();
  if (!box || box.height < 40) return;
  await runPalette(page, "Toggle Panel Visibility", "Toggle Panel Visibility", false);
  await dismissPalette(page);
}

async function openFlow(page: Page): Promise<Frame> {
  await runPalette(page, "Agent Skill Flow", "Graphtale: Open Agent Skill Flow", true);
  return flowFrame(page);
}

async function widenFlow(page: Page, frame: Frame): Promise<void> {
  const shift = sashShiftPx(await flowInnerWidth(frame), FLOW_TARGET_WIDTH);
  if (shift > 0) await dragEditorSash(page, shift);
  const width = await flowInnerWidth(frame);
  console.log(flowWidthLog(width));
  if (width < FLOW_MIN_WIDTH) throw new Error(flowTooNarrowMessage(width));
}

async function dragEditorSash(page: Page, shiftPx: number): Promise<void> {
  const sash = page.locator(".part.editor .monaco-sash.vertical").last();
  const box = await sash.boundingBox();
  if (!box) throw new Error("The editor split was not visible, so Flow could not be widened.");
  const y = Math.round(box.y + box.height / 2);
  const start = Math.round(box.x + box.width / 2);
  await page.mouse.move(start, y);
  await page.mouse.down();
  await page.mouse.move(start - shiftPx, y, { steps: 12 });
  await page.mouse.up();
  await sleep(200);
}

async function flowInnerWidth(frame: Frame): Promise<number> {
  const width = await frame.evaluate(() => window.innerWidth);
  if (typeof width !== "number" || !Number.isFinite(width)) {
    throw new Error("Flow did not report its width.");
  }
  return width;
}

async function showFlow(frame: Frame, plan: DemoPlan): Promise<void> {
  await frame.locator(".react-flow__node").first().waitFor();
  if (!plan.expectsDiagnosis) {
    await sleep(HOLD_FLOW_MS);
    return;
  }
  await frame.locator(".diagnosis-banner").waitFor();
  await frame.getByText("Partial flow", { exact: true }).waitFor();
  await sleep(HOLD_FLOW_MS);
}

async function showConnections(page: Page, frame: Frame, plan: DemoPlan): Promise<void> {
  const step = frame.locator(".react-flow__node", { hasText: plan.stepLabel }).first();
  await pointAndClick(page, step);
  await frame.getByText("From", { exact: true }).waitFor();
  await frame.getByText("Next", { exact: true }).waitFor();
  await sleep(HOLD_LINKS_MS);
  const next = frame.locator(".inspector-nav-btn", { hasText: plan.nextLabel }).first();
  await pointAndClick(page, next);
  await sleep(HOLD_NEXT_MS);
}

async function jumpToSource(page: Page, frame: Frame): Promise<void> {
  const open = frame.getByRole("button", { name: "Open instruction" });
  await pointAndClick(page, open);
  await sleep(HOLD_SOURCE_MS);
}

async function flowFrame(page: Page): Promise<Frame> {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const found = await firstNodeFrame(page.frames());
    if (found) return found;
    await sleep(200);
  }
  throw new Error("Graphtale Flow did not render");
}

async function firstNodeFrame(frames: Frame[]): Promise<Frame | undefined> {
  for (const frame of frames) {
    if (await hasFlowNodes(frame)) return frame;
  }
  return undefined;
}

async function hasFlowNodes(frame: Frame): Promise<boolean> {
  if (!frame.url().startsWith("vscode-webview://")) return false;
  const count = await frame.locator("#root .react-flow__node").count();
  return count > 0;
}

async function pointAndClick(page: Page, locator: Locator): Promise<void> {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Recording target is not visible: bounding box is missing.");
  await showPointer(page, pointerCenter(box));
  await sleep(POINTER_MS);
  await locator.click({ force: true });
}

async function showPointer(page: Page, point: { x: number; y: number }): Promise<void> {
  await page.evaluate(({ x, y }) => {
    const id = "graphtale-demo-pointer";
    let dot = document.getElementById(id);
    if (!dot) {
      dot = document.createElement("div");
      dot.id = id;
      dot.setAttribute(
        "style",
        "position:fixed;left:0;top:0;z-index:2147483647;width:18px;height:18px;margin:-2px 0 0 -2px;border-radius:50%;border:2px solid #f4f1ea;background:#c6f135;box-shadow:0 0 0 2px #111;pointer-events:none;",
      );
      document.documentElement.appendChild(dot);
    }
    dot.style.transform = `translate(${String(x)}px, ${String(y)}px)`;
  }, point);
}

async function readWindowBounds(page: Page, size: { width: number; height: number }): Promise<WindowBounds> {
  const box = await page.evaluate(() => ({
    x: window.screenX,
    y: window.screenY,
    width: window.outerWidth,
    height: window.outerHeight,
  }));
  const bounds = {
    x: numberOr(box.x, 40),
    y: numberOr(box.y, 40),
    width: numberOr(box.width, size.width),
    height: numberOr(box.height, size.height),
  };
  if (bounds.width < 100 || bounds.height < 100) {
    throw new Error("VS Code did not report its window size.");
  }
  return bounds;
}

function numberOr(value: unknown, fallback: number): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  return fallback;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
