import { describe, expect, it } from "vitest";
import { DEMO_HEIGHT, DEMO_WIDTH } from "./captureConfig";
import {
  ffmpegMissingMessage,
  ffmpegProblem,
  gifOutputSize,
  gifScaleFilter,
  paletteUse,
  screenRecordingDeniedMessage,
} from "./captureEncode";

describe("ffmpegProblem", () => {
  it("names brew when ffmpeg is missing", () => {
    const error = Object.assign(new Error("spawn ffmpeg ENOENT"), { code: "ENOENT" });
    expect(ffmpegProblem({ error, status: null })).toBe(ffmpegMissingMessage());
    expect(ffmpegMissingMessage()).toMatch(/brew install ffmpeg/);
  });

  it("accepts a successful version check", () => {
    expect(ffmpegProblem({ status: 0 })).toBeUndefined();
  });
});

describe("screenRecordingDeniedMessage", () => {
  it("points at the macOS Screen Recording setting", () => {
    expect(screenRecordingDeniedMessage()).toMatch(/Privacy & Security > Screen Recording/);
  });
});

describe("gifScaleFilter", () => {
  it("scales a 1600 by 900 window to an 800 by 450 gif at 10 fps", () => {
    expect(gifScaleFilter()).toBe("fps=10,scale=800:-1:flags=lanczos");
    expect(gifOutputSize(DEMO_WIDTH, DEMO_HEIGHT)).toEqual({ width: 800, height: 450 });
  });
});

describe("paletteUse", () => {
  it("builds the paletteuse filter", () => {
    expect(paletteUse("fps=10")).toBe("fps=10[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle");
  });
});
