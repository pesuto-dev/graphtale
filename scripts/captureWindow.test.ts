import { describe, expect, it } from "vitest";
import {
  avfoundationArgs,
  avfoundationScreenIndex,
  chooseMacWindow,
  evenSpan,
  macWindowError,
  parseWindowList,
  recorderCommand,
  recordingFailure,
  screencaptureArgs,
  WINDOW_LIST_SCRIPT,
  x11grabArgs,
  type ListedWindow,
} from "./captureWindow";
import { screenRecordingDeniedMessage } from "./captureEncode";

const codeWindow: ListedWindow = {
  id: 42,
  x: 40,
  y: 40,
  width: 1280,
  height: 800,
  owner: "Code",
  title: "SKILL.md — graphtale-demo-ws",
};

describe("evenSpan", () => {
  it("rounds down to an even size", () => {
    expect(evenSpan(1281)).toBe(1280);
    expect(evenSpan(1)).toBe(2);
  });
});

describe("screencaptureArgs", () => {
  it("records one window without the shadow or the shutter sound", () => {
    expect(screencaptureArgs(42, "/tmp/capture.mov")).toEqual(["-v", "-l", "42", "-o", "-x", "/tmp/capture.mov"]);
  });
});

describe("x11grabArgs", () => {
  it("crops the grab to the window bounds", () => {
    const args = x11grabArgs(":0", { x: 40, y: 48, width: 1280, height: 801 }, "/tmp/capture.mp4");
    expect(args).toContain(":0+40,48");
    expect(args).toContain("1280x800");
  });
});

describe("avfoundation", () => {
  it("reads the screen device index and crops to the window", () => {
    const stderr = "[AVFoundation indev] [0] FaceTime\n[AVFoundation indev] [1] Capture screen 0\n";
    expect(avfoundationScreenIndex(stderr)).toBe(1);
    const args = avfoundationArgs(1, { x: 40, y: 40, width: 1280, height: 800 }, "/tmp/capture.mov");
    expect(args).toContain("1:none");
    expect(args).toContain("crop=1280:800:40:40");
  });
});

describe("chooseMacWindow", () => {
  it("picks the demo workspace window", () => {
    const choice = chooseMacWindow([codeWindow], "graphtale-demo-ws");
    expect(choice.type).toBe("found");
    if (choice.type === "found") expect(choice.window.id).toBe(42);
  });

  it("treats untitled windows as a missing screen-recording permission", () => {
    const choice = chooseMacWindow([{ ...codeWindow, title: "" }], "graphtale-demo-ws");
    expect(macWindowError(choice, "graphtale-demo-ws")).toBe(screenRecordingDeniedMessage());
  });

  it("names a window that is not the demo workspace", () => {
    const choice = chooseMacWindow([{ ...codeWindow, title: "Other" }], "graphtale-demo-ws");
    expect(macWindowError(choice, "graphtale-demo-ws")).toMatch(/graphtale-demo-ws/);
  });
});

const rawWindow = {
  kCGWindowNumber: 42,
  kCGWindowLayer: 0,
  kCGWindowOwnerName: "Code",
  kCGWindowName: "SKILL.md — graphtale-demo-ws",
  kCGWindowBounds: { X: 40, Y: 48, Width: 1280, Height: 800 },
};

describe("parseWindowList", () => {
  it("reads bounds from a CG window object and drops other layers", () => {
    const menu = { ...rawWindow, kCGWindowNumber: 7, kCGWindowLayer: 3, kCGWindowName: "Menu" };
    expect(parseWindowList(JSON.stringify([rawWindow, menu]))).toEqual([{
      id: 42,
      x: 40,
      y: 48,
      width: 1280,
      height: 800,
      owner: "Code",
      title: "SKILL.md — graphtale-demo-ws",
    }]);
  });

  it("accepts an empty list", () => {
    expect(parseWindowList("[]")).toEqual([]);
  });

  it("treats null as no windows", () => {
    expect(parseWindowList("null")).toEqual([]);
  });

  it("rejects a JSON value that is not an array", () => {
    expect(() => parseWindowList("{}")).toThrow(/not a JSON array/);
  });

  it("rejects a broken list", () => {
    expect(() => parseWindowList("nope")).toThrow(/window list/);
  });
});

describe("WINDOW_LIST_SCRIPT", () => {
  it("unwraps the CFArray before using it and leaves filtering to the parser", () => {
    expect(WINDOW_LIST_SCRIPT).toContain("ObjC.deepUnwrap(ObjC.castRefToObject(info)) || []");
    expect(WINDOW_LIST_SCRIPT).toContain("if (!Array.isArray(list))");
    expect(WINDOW_LIST_SCRIPT).not.toContain(".filter");
  });
});

describe("recorderCommand", () => {
  it("uses screencapture for a macOS window id", () => {
    const command = recorderCommand({ platform: "darwin", mode: "screencapture", windowId: 7 }, "/tmp/a.mov");
    expect(command).toEqual({ command: "screencapture", args: screencaptureArgs(7, "/tmp/a.mov") });
  });

  it("uses ffmpeg x11grab on Linux", () => {
    const bounds = { x: 1, y: 2, width: 100, height: 80 };
    const command = recorderCommand({ platform: "linux", display: ":1", bounds }, "/tmp/a.mp4");
    expect(command.command).toBe("ffmpeg");
    expect(command.args).toEqual(x11grabArgs(":1", bounds, "/tmp/a.mp4"));
  });
});

describe("recordingFailure", () => {
  it("explains a tiny macOS capture as a permission failure", () => {
    expect(recordingFailure("darwin", "", 0)).toBe(screenRecordingDeniedMessage());
  });

  it("accepts a captured file", () => {
    expect(recordingFailure("linux", "", 50_000)).toBeUndefined();
  });
});
