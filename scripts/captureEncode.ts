import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { clipProblem } from "./demoClip";

export interface EncodePaths {
  rawVideo: string;
  outFile: string;
}

/** README gif width. Height follows the recorded window. A 1600×900 window becomes 800×450. */
export const GIF_OUTPUT_WIDTH = 800;
export const GIF_FPS = 10;

export function gifScaleFilter(): string {
  return `fps=${String(GIF_FPS)},scale=${String(GIF_OUTPUT_WIDTH)}:-1:flags=lanczos`;
}

export function gifOutputSize(windowWidth: number, windowHeight: number): { width: number; height: number } {
  return {
    width: GIF_OUTPUT_WIDTH,
    height: Math.round((GIF_OUTPUT_WIDTH * windowHeight) / windowWidth),
  };
}

export function ffmpegMissingMessage(): string {
  return "ffmpeg was not found on PATH. Install it and run npm run demo:gif again. On macOS: brew install ffmpeg.";
}

export function screenRecordingDeniedMessage(): string {
  return [
    "macOS blocked screen recording, so the VS Code window could not be captured.",
    "Open System Settings > Privacy & Security > Screen Recording and enable the terminal or IDE that runs npm run demo:gif.",
    "Quit and reopen that app, then run npm run demo:gif again.",
  ].join(" ");
}

export function assertFfmpeg(): void {
  const problem = ffmpegProblem(spawnSync("ffmpeg", ["-version"], { stdio: "ignore" }));
  if (problem) throw new Error(problem);
}

export function ffmpegProblem(result: Pick<SpawnSyncReturns<string>, "error" | "status">): string | undefined {
  if (result.error && "code" in result.error && result.error.code === "ENOENT") return ffmpegMissingMessage();
  if (result.error) return `ffmpeg failed: ${result.error.message}`;
  if (result.status !== 0) return ffmpegMissingMessage();
  return undefined;
}

export function encodeGif(paths: EncodePaths): void {
  const palette = path.join(path.dirname(paths.rawVideo), "graphtale-demo-palette.png");
  const filter = gifScaleFilter();
  run("ffmpeg", ["-y", "-i", paths.rawVideo, "-vf", `${filter},palettegen=max_colors=96:stats_mode=diff`, "-update", "1", palette]);
  run("ffmpeg", ["-y", "-i", paths.rawVideo, "-i", palette, "-lavfi", paletteUse(filter), paths.outFile]);
}

export function assertGif(file: string): void {
  const sizeBytes = fs.statSync(file).size;
  const durationSeconds = probeDuration(file);
  const problem = clipProblem(durationSeconds, sizeBytes);
  if (problem) throw new Error(`clip out of range: ${problem}`);
  console.log(`Wrote ${file} (${String(sizeBytes)} bytes, ${durationSeconds.toFixed(2)}s)`);
}

export function paletteUse(filter: string): string {
  return `${filter}[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`;
}

function run(command: string, args: string[]): void {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.error && "code" in result.error && result.error.code === "ENOENT") {
    throw new Error(ffmpegMissingMessage());
  }
  if (result.error) throw new Error(`${command} failed: ${result.error.message}`);
  if (result.status !== 0) throw new Error(`${command} exited ${exitStatus(result.status)}`);
}

function probeDuration(file: string): number {
  const probed = spawnSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file],
    { encoding: "utf8" },
  );
  if (probed.error && "code" in probed.error && probed.error.code === "ENOENT") {
    throw new Error(ffmpegMissingMessage());
  }
  if (probed.error) throw new Error(`ffprobe failed: ${probed.error.message}`);
  if (probed.status !== 0) throw new Error(`ffprobe exited ${exitStatus(probed.status)}`);
  return durationNumber(probed.stdout);
}

function durationNumber(stdout: string | Buffer | null | undefined): number {
  if (typeof stdout !== "string") throw new Error("ffprobe returned no duration");
  const duration = Number(stdout.trim());
  if (!Number.isFinite(duration)) throw new Error(`ffprobe duration is not a number: ${stdout.trim()}`);
  return duration;
}

function exitStatus(status: number | null): string {
  if (status === null) return "null";
  return String(status);
}
