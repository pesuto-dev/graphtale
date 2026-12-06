import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import * as fs from "node:fs";
import { screenRecordingDeniedMessage } from "./captureEncode";

export interface WindowBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ListedWindow {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  owner: string;
  title: string;
}

export type MacWindowChoice =
  | { type: "found"; window: ListedWindow }
  | { type: "denied" }
  | { type: "missing" };

export type CaptureTarget =
  | { platform: "darwin"; mode: "screencapture"; windowId: number }
  | { platform: "darwin"; mode: "avfoundation"; deviceIndex: number; bounds: WindowBounds }
  | { platform: "linux"; display: string; bounds: WindowBounds };

export interface Recording {
  child: ChildProcess;
  rawVideo: string;
  platform: "darwin" | "linux";
  stderr: () => string;
}

/** Dumps CGWindowListCopyWindowInfo. Bounds and layer filtering stay in parseWindowList. */
export const WINDOW_LIST_SCRIPT = `
ObjC.import("CoreGraphics");
const options = $.kCGWindowListOptionOnScreenOnly | $.kCGWindowListExcludeDesktopElements;
const info = $.CGWindowListCopyWindowInfo(options, 0);
const list = ObjC.deepUnwrap(ObjC.castRefToObject(info)) || [];
if (!Array.isArray(list)) {
  throw new Error("CGWindowListCopyWindowInfo did not unwrap to an array");
}
JSON.stringify(list);
`;

export function evenSpan(value: number): number {
  const rounded = Math.max(2, Math.floor(value));
  return rounded - (rounded % 2);
}

export function screencaptureArgs(windowId: number, outFile: string): string[] {
  return ["-v", "-l", String(windowId), "-o", "-x", outFile];
}

export function x11grabArgs(display: string, bounds: WindowBounds, outFile: string): string[] {
  const width = evenSpan(bounds.width);
  const height = evenSpan(bounds.height);
  return [
    "-y", "-f", "x11grab",
    "-video_size", `${String(width)}x${String(height)}`,
    "-framerate", "20",
    "-i", `${display}+${String(bounds.x)},${String(bounds.y)}`,
    "-c:v", "libx264", "-pix_fmt", "yuv420p",
    outFile,
  ];
}

export function avfoundationScreenIndex(stderr: string): number | undefined {
  const match = /\[(\d+)\] Capture screen 0/.exec(stderr);
  if (!match?.[1]) return undefined;
  const index = Number(match[1]);
  return Number.isInteger(index) ? index : undefined;
}

export function avfoundationArgs(deviceIndex: number, bounds: WindowBounds, outFile: string): string[] {
  const width = evenSpan(bounds.width);
  const height = evenSpan(bounds.height);
  const crop = `crop=${String(width)}:${String(height)}:${String(bounds.x)}:${String(bounds.y)}`;
  return [
    "-y", "-f", "avfoundation", "-framerate", "20", "-capture_cursor", "1",
    "-i", `${String(deviceIndex)}:none`,
    "-vf", crop,
    "-c:v", "libx264", "-pix_fmt", "yuv420p",
    outFile,
  ];
}

export function parseWindowList(stdout: string): ListedWindow[] {
  const parsed = jsonValue(stdout);
  if (parsed === null) return [];
  if (!Array.isArray(parsed)) throw new Error("macOS window list was not a JSON array");
  return parsed.flatMap(normalizeWindow);
}

export function chooseMacWindow(windows: readonly ListedWindow[], titleNeedle: string): MacWindowChoice {
  const match = windows
    .filter((item) => item.title.includes(titleNeedle) && item.width > 0 && item.height > 0)
    .sort((a, b) => b.width * b.height - a.width * a.height)
    .at(0);
  if (match) return { type: "found", window: match };
  if (windows.length === 0 || windows.every((window) => window.title.length === 0)) return { type: "denied" };
  return { type: "missing" };
}

export function macWindowError(choice: MacWindowChoice, titleNeedle: string): string | undefined {
  switch (choice.type) {
    case "found":
      return undefined;
    case "denied":
      return screenRecordingDeniedMessage();
    case "missing":
      return `Could not find a VS Code window whose title contains "${titleNeedle}".`;
    default: {
      const exhaustive: never = choice;
      return exhaustive;
    }
  }
}

export function recorderCommand(target: CaptureTarget, outFile: string): { command: string; args: string[] } {
  switch (target.platform) {
    case "darwin":
      return darwinCommand(target, outFile);
    case "linux":
      return { command: "ffmpeg", args: x11grabArgs(target.display, target.bounds, outFile) };
    default: {
      const exhaustive: never = target;
      return exhaustive;
    }
  }
}

export function recordingFailure(platform: "darwin" | "linux", stderr: string, bytes: number): string | undefined {
  if (platform === "darwin" && (bytes < 1024 || deniedText(stderr))) return screenRecordingDeniedMessage();
  if (bytes < 1024) return `Recording file is empty. ${stderr.trim()}`.trim();
  return undefined;
}

export function listMacWindows(): ListedWindow[] {
  const result = spawnSync("osascript", ["-l", "JavaScript", "-e", WINDOW_LIST_SCRIPT], { encoding: "utf8" });
  if (result.error) throw new Error(`osascript failed: ${result.error.message}`);
  if (result.status !== 0) {
    throw new Error(`osascript exited ${exitStatus(result.status)}: ${result.stderr.trim()}`);
  }
  return parseWindowList(result.stdout);
}

export function resolveCaptureTarget(input: {
  platform: NodeJS.Platform;
  display: string | undefined;
  titleNeedle: string;
  bounds: WindowBounds;
}): CaptureTarget {
  if (input.platform === "darwin") return darwinTarget(input.titleNeedle, input.bounds);
  if (input.platform === "linux") return linuxTarget(input.display, input.bounds);
  throw new Error(`npm run demo:gif records on macOS and Linux. This machine is ${input.platform}.`);
}

export function startWindowRecording(target: CaptureTarget, rawVideo: string): Recording {
  fs.rmSync(rawVideo, { force: true });
  const spec = recorderCommand(target, rawVideo);
  let stderr = "";
  const child = spawn(spec.command, spec.args, { stdio: ["ignore", "ignore", "pipe"] });
  const stderrStream = child.stderr;
  stderrStream.setEncoding("utf8");
  stderrStream.on("data", (chunk: string | Buffer) => {
    stderr += chunk.toString();
  });
  child.on("error", (error: Error) => {
    stderr += error.message;
  });
  return { child, rawVideo, platform: target.platform, stderr: () => stderr };
}

export async function stopWindowRecording(recording: Recording): Promise<void> {
  if (recording.child.exitCode === null && recording.child.signalCode === null) {
    recording.child.kill("SIGINT");
  }
  const exited = await exitedWithin(recording.child, 8000);
  if (!exited) {
    recording.child.kill("SIGKILL");
    throw new Error("The screen recorder did not exit after SIGINT");
  }
  const bytes = fs.existsSync(recording.rawVideo) ? fs.statSync(recording.rawVideo).size : 0;
  const problem = recordingFailure(recording.platform, recording.stderr(), bytes);
  if (problem) throw new Error(problem);
}

function darwinCommand(
  target: Extract<CaptureTarget, { platform: "darwin" }>,
  outFile: string,
): { command: string; args: string[] } {
  if (target.mode === "screencapture") {
    return { command: "screencapture", args: screencaptureArgs(target.windowId, outFile) };
  }
  return { command: "ffmpeg", args: avfoundationArgs(target.deviceIndex, target.bounds, outFile) };
}

function darwinTarget(titleNeedle: string, bounds: WindowBounds): CaptureTarget {
  const choice = chooseMacWindow(listMacWindows(), titleNeedle);
  const problem = macWindowError(choice, titleNeedle);
  if (problem || choice.type !== "found") throw new Error(problem ?? "VS Code window was not found");
  if (commandExists("screencapture")) {
    return { platform: "darwin", mode: "screencapture", windowId: choice.window.id };
  }
  const deviceIndex = avfoundationScreenIndex(avfoundationDevices());
  if (deviceIndex === undefined) {
    throw new Error("screencapture is missing and ffmpeg found no avfoundation screen device.");
  }
  return { platform: "darwin", mode: "avfoundation", deviceIndex, bounds: boundsFrom(choice.window, bounds) };
}

function linuxTarget(display: string | undefined, bounds: WindowBounds): CaptureTarget {
  if (!display) {
    throw new Error("Linux window recording needs DISPLAY so ffmpeg can x11grab the VS Code window.");
  }
  return { platform: "linux", display, bounds };
}

function boundsFrom(window: ListedWindow, fallback: WindowBounds): WindowBounds {
  if (window.width > 0 && window.height > 0) {
    return { x: window.x, y: window.y, width: window.width, height: window.height };
  }
  return fallback;
}

function avfoundationDevices(): string {
  const result = spawnSync("ffmpeg", ["-f", "avfoundation", "-list_devices", "true", "-i", ""], { encoding: "utf8" });
  return `${result.stdout}\n${result.stderr}`;
}

function commandExists(command: string): boolean {
  const result = spawnSync("which", [command], { stdio: "ignore" });
  return result.status === 0;
}

function jsonValue(stdout: string): unknown {
  try {
    return JSON.parse(stdout);
  } catch (error) {
    const message = error instanceof Error ? error.message : "invalid JSON";
    throw new Error(`Could not read the macOS window list: ${message}`, { cause: error });
  }
}

function normalizeWindow(value: unknown): ListedWindow[] {
  if (!isRecord(value) || skippedLayer(value.kCGWindowLayer)) return [];
  const id = finiteNumber(value.kCGWindowNumber);
  const bounds = boundsFromRaw(value.kCGWindowBounds);
  if (id === undefined || !bounds) return [];
  return [{
    id,
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    owner: textField(value.kCGWindowOwnerName),
    title: textField(value.kCGWindowName),
  }];
}

function boundsFromRaw(value: unknown): WindowBounds | undefined {
  if (!isRecord(value)) return undefined;
  const x = requiredBound(value, "X");
  const y = requiredBound(value, "Y");
  const width = requiredBound(value, "Width");
  const height = requiredBound(value, "Height");
  return { x, y, width, height };
}

function requiredBound(record: Record<string, unknown>, key: string): number {
  const value = finiteNumber(record[key]);
  if (value === undefined) throw new Error(`macOS window bounds are missing a numeric ${key}`);
  return value;
}

function skippedLayer(value: unknown): boolean {
  const layer = finiteNumber(value);
  return layer !== undefined && layer !== 0;
}

function finiteNumber(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  return value;
}

function textField(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function deniedText(stderr: string): boolean {
  return /screen recording|permission|not authorized|could not create image|not permitted/i.test(stderr);
}

function exitStatus(status: number | null): string {
  if (status === null) return "null";
  return String(status);
}

function exitedWithin(recorder: ChildProcess, timeoutMs: number): Promise<boolean> {
  if (recorder.exitCode !== null || recorder.signalCode !== null) return Promise.resolve(true);
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      resolve(false);
    }, timeoutMs);
    recorder.once("exit", () => {
      clearTimeout(timer);
      resolve(true);
    });
  });
}
