import { describe, expect, it } from "vitest";
import type { SkillEdge, SkillNode } from "@shared/protocol";
import { inspectorCaption, inspectorLinks, inspectorPlace, inspectorRole, sourceLines } from "./inspectorModel";

function node(id: string, label: string): SkillNode {
  return { id, label, kind: "reference", path: `/skills/demo/${label}.md`, summary: "", uses: [] };
}

describe("inspector place", () => {
  it("keeps the skill folder and the file name", () => {
    expect(inspectorPlace("/Users/benvandenberge/.claude/skills/domain-modeling/SKILL.md")).toBe("domain-modeling/SKILL.md");
  });

  it("names one line when the range does not span", () => {
    expect(sourceLines({ path: "SKILL.md", startLine: 12, endLine: 12 })).toBe("line 12");
    expect(sourceLines({ path: "SKILL.md", startLine: 12, endLine: 18 })).toBe("lines 12–18");
  });
});

describe("inspector links", () => {
  const nodes = [node("a", "Gather"), node("b", "Classify")];
  const edges: SkillEdge[] = [{ from: "a", to: "b", relationship: "inferred", label: "then" }];

  it("names the next step and where this step came from", () => {
    expect(inspectorLinks(edges, nodes, "a", "out")).toEqual([{ id: "b", label: "then → Classify (inferred)" }]);
    expect(inspectorLinks(edges, nodes, "b", "in")).toEqual([{ id: "a", label: "Gather (inferred)" }]);
  });

  it("drops the file pill and keeps branch or block", () => {
    expect(inspectorRole(node("a", "Gather"))).toBeUndefined();
    expect(inspectorRole({ ...node("g", "Check"), kind: "gate" })).toBe("branch");
  });

  it("says the text is an instruction, not a trace", () => {
    expect(inspectorCaption({ ...node("a", "Gather"), source: { path: "SKILL.md", startLine: 1, endLine: 1 } })).toMatch(/not an execution trace/);
  });
});
