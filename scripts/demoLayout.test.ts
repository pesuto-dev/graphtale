import { describe, expect, it } from "vitest";
import { DEMO_WIDTH } from "./captureConfig";
import {
  EDITOR_LAYOUT_KEY,
  FLOW_GROUP_RATIO,
  FLOW_MIN_WIDTH,
  SKILL_GROUP_RATIO,
  editorLayoutArg,
  flowPaneWidth,
  flowTooNarrowMessage,
} from "./demoLayout";

describe("editorLayoutArg", () => {
  it("places SKILL.md at 35% and Flow at 65%, side by side", () => {
    expect(SKILL_GROUP_RATIO + FLOW_GROUP_RATIO).toBe(1);
    expect(editorLayoutArg()).toEqual({
      orientation: 0,
      groups: [{ size: 0.35 }, { size: 0.65 }],
    });
    expect(EDITOR_LAYOUT_KEY).toBe("ctrl+alt+shift+l");
  });
});

describe("flowPaneWidth", () => {
  it("gives Flow 1040px in the 1600px demo window", () => {
    expect(flowPaneWidth(DEMO_WIDTH)).toBe(1040);
    expect(flowPaneWidth(DEMO_WIDTH)).toBeGreaterThan(FLOW_MIN_WIDTH);
  });
});

describe("flowTooNarrowMessage", () => {
  it("names the 720px inspector breakpoint", () => {
    expect(flowTooNarrowMessage(640)).toMatch(new RegExp(String(FLOW_MIN_WIDTH)));
    expect(flowTooNarrowMessage(640)).toMatch(/inspector docks at the bottom/);
  });
});
