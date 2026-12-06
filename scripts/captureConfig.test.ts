import { describe, expect, it } from "vitest";
import {
  commandChord,
  demoGifConfig,
  linuxDisplayMessage,
  readDemoArgs,
  recordingBlocker,
} from "./captureConfig";

describe("captureDisplay via demoGifConfig", () => {
  it("leaves display unset when DISPLAY is missing", () => {
    expect(demoGifConfig([], {}).display).toBeUndefined();
  });

  it("keeps a display set in the environment", () => {
    expect(demoGifConfig([], { DISPLAY: ":1" }).display).toBe(":1");
  });
});

describe("readDemoArgs", () => {
  it("defaults to a recorded review demo", () => {
    expect(readDemoArgs([])).toEqual({ dryRun: false, mermaid: false });
  });

  it("accepts a dry run and the mermaid flag", () => {
    expect(readDemoArgs(["--dry-run", "--mermaid"])).toEqual({ dryRun: true, mermaid: true });
  });

  it("rejects an unknown flag", () => {
    expect(() => readDemoArgs(["--record"])).toThrow(/--dry-run, --mermaid/);
  });
});

describe("demoGifConfig", () => {
  it("selects the mermaid skill and a fixed 1600 by 900 twelve second clip", () => {
    const config = demoGifConfig(["--mermaid"], {});
    expect(config.kind).toBe("mermaid");
    expect(config.durationMs).toBe(12_000);
    expect(config.width).toBe(1600);
    expect(config.height).toBe(900);
    expect(config.dryRun).toBe(false);
  });
});

describe("commandChord", () => {
  it("uses the command key on macOS", () => {
    expect(commandChord("darwin", "palette")).toBe("Meta+Shift+P");
    expect(commandChord("darwin", "quickOpen")).toBe("Meta+P");
    expect(commandChord("darwin", "sidebar")).toBe("Meta+B");
  });

  it("uses the control key on Linux", () => {
    expect(commandChord("linux", "palette")).toBe("Control+Shift+P");
    expect(commandChord("linux", "quickOpen")).toBe("Control+P");
  });
});

describe("recordingBlocker", () => {
  it("refuses a Linux session with no display, including a dry run", () => {
    expect(recordingBlocker("linux", undefined, true)).toBe(linuxDisplayMessage());
    expect(recordingBlocker("linux", undefined, false)).toBe(linuxDisplayMessage());
  });

  it("allows macOS recording and a dry run without DISPLAY", () => {
    expect(recordingBlocker("darwin", undefined, false)).toBeUndefined();
    expect(recordingBlocker("darwin", undefined, true)).toBeUndefined();
  });

  it("rejects recording on other platforms", () => {
    expect(recordingBlocker("win32", undefined, false)).toMatch(/macOS and Linux/);
  });

  it("lets other platforms walk the steps without recording", () => {
    expect(recordingBlocker("win32", undefined, true)).toBeUndefined();
  });
});
