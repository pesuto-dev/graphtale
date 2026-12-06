import type { DemoKind } from "./demoWorkspace";

/** Wide enough that, with the side bar hidden, Flow can keep ≥ 900px beside the editor. */
export const DEMO_WIDTH = 1600;
export const DEMO_HEIGHT = 900;
/** Fixed recording length. The clip check still requires 10–15 seconds. */
export const DEMO_DURATION_MS = 12_000;
export const DEMO_LAUNCH_TIMEOUT_MS = 90_000;

export interface DemoGifConfig {
  dryRun: boolean;
  kind: DemoKind;
  durationMs: number;
  width: number;
  height: number;
  display: string | undefined;
}

export function captureDisplay(env: NodeJS.ProcessEnv): string | undefined {
  const value = env.DISPLAY;
  if (typeof value !== "string" || value.length === 0) return undefined;
  return value;
}

export function demoGifConfig(argv: readonly string[], env: NodeJS.ProcessEnv): DemoGifConfig {
  const flags = readDemoArgs(argv);
  return {
    dryRun: flags.dryRun,
    kind: flags.mermaid ? "mermaid" : "review",
    durationMs: DEMO_DURATION_MS,
    width: DEMO_WIDTH,
    height: DEMO_HEIGHT,
    display: captureDisplay(env),
  };
}

export function readDemoArgs(argv: readonly string[]): { dryRun: boolean; mermaid: boolean } {
  let dryRun = false;
  let mermaid = false;
  for (const arg of argv) {
    if (arg === "--dry-run") dryRun = true;
    else if (arg === "--mermaid") mermaid = true;
    else if (arg.startsWith("-")) {
      throw new Error(`Unknown demo:gif option ${arg}. Supported options: --dry-run, --mermaid.`);
    }
  }
  return { dryRun, mermaid };
}

export function commandChord(platform: NodeJS.Platform, chord: "palette" | "quickOpen" | "sidebar"): string {
  const meta = platform === "darwin";
  switch (chord) {
    case "palette":
      return meta ? "Meta+Shift+P" : "Control+Shift+P";
    case "quickOpen":
      return meta ? "Meta+P" : "Control+P";
    case "sidebar":
      return meta ? "Meta+B" : "Control+B";
    default: {
      const exhaustive: never = chord;
      return exhaustive;
    }
  }
}

/** Why VS Code cannot be opened, or why a recording cannot start. */
export function recordingBlocker(platform: NodeJS.Platform, display: string | undefined, dryRun: boolean): string | undefined {
  if (platform === "linux" && !display) return linuxDisplayMessage();
  if (dryRun) return undefined;
  if (platform === "darwin" || platform === "linux") return undefined;
  return `npm run demo:gif records on macOS and Linux. This machine is ${platform}.`;
}

export function linuxDisplayMessage(): string {
  return "On Linux, VS Code needs DISPLAY to open its window. Clicks go through CDP and do not use xdotool. Recording then uses ffmpeg x11grab on that window. Run npm run demo:gif from a desktop session. --dry-run skips the recording, but still opens VS Code.";
}
