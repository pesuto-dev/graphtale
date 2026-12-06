import { spawn, type ChildProcess } from "node:child_process";
import * as fs from "node:fs";
import * as http from "node:http";
import * as path from "node:path";
import { downloadAndUnzipVSCode } from "@vscode/test-electron";
import { DEMO_LAUNCH_TIMEOUT_MS } from "./captureConfig";
import { EDITOR_LAYOUT_KEY, editorLayoutArg } from "./demoLayout";

export interface LaunchPaths {
  workspaceDir: string;
  extensionRoot: string;
  userDataDir: string;
  extensionsDir: string;
  port: number;
  width: number;
  height: number;
}

export interface Workbench {
  cdpUrl: string;
  close: () => Promise<void>;
}

const USER_SETTINGS = {
  "security.workspace.trust.enabled": false,
  "workbench.startupEditor": "none",
  "workbench.welcomePage.walkthroughs.openOnInstall": false,
  "update.mode": "none",
  "telemetry.telemetryLevel": "off",
  "workbench.colorTheme": "Default Dark Modern",
  "editor.minimap.enabled": false,
  "editor.fontSize": 13,
  "workbench.activityBar.location": "hidden",
  "workbench.panel.opensMaximized": "never",
  "workbench.tips.enabled": false,
  "extensions.ignoreRecommendations": true,
  "workbench.secondarySideBar.defaultVisibility": "hidden",
  "window.restoreWindows": "none",
};

export function workbenchLaunchArgs(input: LaunchPaths): string[] {
  return [
    input.workspaceDir,
    "--no-sandbox",
    "--disable-gpu-sandbox",
    "--disable-updates",
    "--skip-welcome",
    "--skip-release-notes",
    "--no-cached-data",
    "--disable-workspace-trust",
    "--disable-telemetry",
    "--disable-crash-reporter",
    "--disable-extensions",
    `--extensionDevelopmentPath=${input.extensionRoot}`,
    `--user-data-dir=${input.userDataDir}`,
    `--extensions-dir=${input.extensionsDir}`,
    `--remote-debugging-port=${String(input.port)}`,
    "--new-window",
    `--window-size=${String(input.width)},${String(input.height)}`,
    "--window-position=40,40",
    "--force-device-scale-factor=1",
  ];
}

export function writeUserSettings(userDataDir: string): void {
  const dir = path.join(userDataDir, "User");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "settings.json"), `${JSON.stringify(USER_SETTINGS, null, 2)}\n`, "utf8");
  const binding = { key: EDITOR_LAYOUT_KEY, command: "vscode.setEditorLayout", args: editorLayoutArg() };
  fs.writeFileSync(path.join(dir, "keybindings.json"), `${JSON.stringify([binding], null, 2)}\n`, "utf8");
}

export function workbenchEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const next = { ...env };
  delete next.ELECTRON_RUN_AS_NODE;
  return next;
}

export async function launchCleanWorkbench(input: LaunchPaths): Promise<Workbench> {
  writeUserSettings(input.userDataDir);
  fs.mkdirSync(input.extensionsDir, { recursive: true });
  const executable = await downloadAndUnzipVSCode("stable");
  const child = spawn(executable, workbenchLaunchArgs(input), {
    env: workbenchEnv(process.env),
    stdio: ["ignore", "pipe", "pipe"],
  });
  const logs = collectLogs(child);
  try {
    await waitForCdp(input.port, child, DEMO_LAUNCH_TIMEOUT_MS);
  } catch (error) {
    await stopChild(child);
    const detail = error instanceof Error ? error.message : "VS Code did not start";
    throw new Error(`${detail}\n${logs.tail()}`, { cause: error });
  }
  return {
    cdpUrl: `http://127.0.0.1:${String(input.port)}`,
    close: () => stopChild(child),
  };
}

export async function waitForCdp(port: number, child: ChildProcess, timeoutMs: number): Promise<void> {
  const url = `http://127.0.0.1:${String(port)}/json/version`;
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (child.exitCode !== null) {
      throw new Error(`VS Code exited before the DevTools port opened (code ${String(child.exitCode)}).`);
    }
    if (await cdpReady(url)) return;
    await sleep(200);
  }
  throw new Error(`VS Code did not open a DevTools port at ${url} within ${String(timeoutMs)}ms.`);
}

function collectLogs(child: ChildProcess): { tail: () => string } {
  let text = "";
  const append = (chunk: Buffer): void => {
    text = `${text}${chunk.toString("utf8")}`.slice(-4000);
  };
  child.stdout?.on("data", append);
  child.stderr?.on("data", append);
  child.on("error", (error: Error) => {
    text = `${text}\n${error.message}`;
  });
  return { tail: () => text.trim() };
}

function cdpReady(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on("error", () => {
      resolve(false);
    });
    req.setTimeout(1000, () => {
      req.destroy();
      resolve(false);
    });
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function stopChild(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) return;
  child.kill("SIGTERM");
  const exited = await exitedWithin(child, 4000);
  if (!exited) child.kill("SIGKILL");
}

function exitedWithin(child: ChildProcess, timeoutMs: number): Promise<boolean> {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve(true);
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      resolve(false);
    }, timeoutMs);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve(true);
    });
  });
}
