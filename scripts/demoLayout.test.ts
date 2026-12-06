import { describe, expect, it } from "vitest";
import { FLOW_MIN_WIDTH, FLOW_TARGET_WIDTH, flowTooNarrowMessage, sashShiftPx } from "./demoLayout";

describe("sashShiftPx", () => {
  it("does not move a pane that is already wide enough", () => {
    expect(sashShiftPx(FLOW_TARGET_WIDTH, FLOW_TARGET_WIDTH)).toBe(0);
    expect(sashShiftPx(1100, FLOW_TARGET_WIDTH)).toBe(0);
  });

  it("asks for the pixels Flow still needs", () => {
    expect(sashShiftPx(640, FLOW_TARGET_WIDTH)).toBe(260);
  });
});

describe("flowTooNarrowMessage", () => {
  it("names the 720px inspector breakpoint", () => {
    expect(flowTooNarrowMessage(640)).toMatch(new RegExp(String(FLOW_MIN_WIDTH)));
    expect(flowTooNarrowMessage(640)).toMatch(/inspector docks at the bottom/);
  });
});
