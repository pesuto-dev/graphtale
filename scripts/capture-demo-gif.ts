/**
 * Record docs/media/demo.gif from a clean VS Code window.
 *
 *   npm run demo:gif
 *   npm run demo:gif -- --dry-run
 *   npm run demo:gif -- --mermaid
 *
 * `npm run demo:gif` compiles first. This file downloads a stable VS Code,
 * opens the example skill, drives Flow over CDP, records only that window,
 * and encodes the gif with ffmpeg. It does not publish.
 */
import * as fs from "node:fs";
import * as net from "node:net";
import * as os from "node:os";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { demoGifConfig, recordingBlocker, type DemoGifConfig } from "./captureConfig";
import { connectWorkbench, fitWorkbenchWindow, playDemo, prepareWorkbench } from "./captureDrive";
import { assertFfmpeg, assertGif, encodeGif } from "./captureEncode";
import { launchCleanWorkbench, type LaunchPaths } from "./captureLaunch";
import { resolveCaptureTarget, startWindowRecording, stopWindowRecording } from "./captureWindow";
import { DEMO_WORKSPACE_NAME, demoPlan, writeDemoWorkspace } from "./demoWorkspace";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export async function captureDemoGif(): Promise<void> {
  const config = demoGifConfig(process.argv.slice(2), process.env);
  const blocker = recordingBlocker(process.platform, config.display, config.dryRun);
  if (blocker) throw new Error(blocker);
  requireBuild(root);
  if (!config.dryRun) assertFfmpeg();
  const workspaceDir = writeDemoWorkspace(os.tmpdir(), config.kind);
  const runtime = createRuntime();
  const port = await reservePort();
  console.log(config.dryRun ? "Dry run: driving VS Code without recording." : "Launching a clean VS Code.");
  const workbench = await launchCleanWorkbench(launchPaths(workspaceDir, runtime, port, config));
  try {
    await drive(workbench.cdpUrl, config, runtime.rawVideo);
  } finally {
    await workbench.close();
    fs.rmSync(runtime.base, { recursive: true, force: true });
  }
}

async function drive(cdpUrl: string, config: DemoGifConfig, rawVideo: string): Promise<void> {
  const page = await connectWorkbench(cdpUrl);
  await prepareWorkbench(page);
  const bounds = await fitWorkbenchWindow(page, config);
  if (config.dryRun) {
    await playDemo(page, demoPlan(config.kind));
    console.log("Dry run finished. No gif was written.");
    return;
  }
  await recordDemo(page, config, rawVideo, bounds);
}

async function recordDemo(
  page: Awaited<ReturnType<typeof connectWorkbench>>,
  config: DemoGifConfig,
  rawVideo: string,
  bounds: Awaited<ReturnType<typeof fitWorkbenchWindow>>,
): Promise<void> {
  const target = resolveCaptureTarget({
    platform: process.platform,
    display: config.display,
    titleNeedle: DEMO_WORKSPACE_NAME,
    bounds,
  });
  console.log("Recording the VS Code window.");
  const recording = startWindowRecording(target, rawVideo);
  const started = Date.now();
  const playError = await playThen(recording, page, config, started);
  if (playError) throw playError;
  const outFile = path.join(root, "docs", "media", "demo.gif");
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  encodeGif({ rawVideo, outFile });
  assertGif(outFile);
}

async function playThen(
  recording: ReturnType<typeof startWindowRecording>,
  page: Awaited<ReturnType<typeof connectWorkbench>>,
  config: DemoGifConfig,
  started: number,
): Promise<Error | undefined> {
  let playError: Error | undefined;
  try {
    await playDemo(page, demoPlan(config.kind));
    await pad(started, config.durationMs);
  } catch (error) {
    playError = toError(error);
  }
  try {
    await stopWindowRecording(recording);
  } catch (error) {
    if (!playError) return toError(error);
  }
  return playError;
}

function toError(error: unknown): Error {
  if (error instanceof Error) return error;
  return new Error("demo:gif failed");
}

function launchPaths(workspaceDir: string, runtime: RuntimeDirs, port: number, config: DemoGifConfig): LaunchPaths {
  return {
    workspaceDir,
    extensionRoot: root,
    userDataDir: runtime.userDataDir,
    extensionsDir: runtime.extensionsDir,
    port,
    width: config.width,
    height: config.height,
  };
}

interface RuntimeDirs {
  base: string;
  userDataDir: string;
  extensionsDir: string;
  rawVideo: string;
}

function createRuntime(): RuntimeDirs {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "graphtale-demo-"));
  const rawVideo = process.platform === "darwin" ? "capture.mov" : "capture.mp4";
  return {
    base,
    userDataDir: path.join(base, "user-data"),
    extensionsDir: path.join(base, "extensions"),
    rawVideo: path.join(base, rawVideo),
  };
}

function requireBuild(repoRoot: string): void {
  const host = path.join(repoRoot, "dist", "extension.js");
  const web = path.join(repoRoot, "dist", "webview", "main.js");
  if (!fs.existsSync(host) || !fs.existsSync(web)) {
    throw new Error("The extension is not built. Run npm run demo:gif (it compiles first).");
  }
}

function reservePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("Could not reserve a debugging port"));
        return;
      }
      const port = address.port;
      server.close(() => {
        resolve(port);
      });
    });
  });
}

function pad(started: number, durationMs: number): Promise<void> {
  const remain = durationMs - (Date.now() - started);
  if (remain <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, remain));
}

captureDemoGif().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
