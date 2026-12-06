import { describe, expect, it } from "vitest";
import type { SkillEdge, SkillNode } from "@shared/protocol";
import {
  distinctSummary,
  inspectorLinks,
  inspectorPlace,
  inspectorRole,
  isPlainCodeFile,
  resourceBasename,
  sourceHeading,
  sourceLines,
  sourceRangeTag,
} from "./inspectorModel";

function node(id: string, label: string, overrides: Partial<SkillNode> = {}): SkillNode {
  return {
    id,
    label,
    kind: "reference",
    path: `/skills/demo/${label}.md`,
    summary: "",
    uses: [],
    ...overrides,
  };
}

describe("inspector place and ranges", () => {
  it("keeps the skill folder and the file name", () => {
    expect(inspectorPlace("/Users/benvandenberge/.claude/skills/domain-modeling/SKILL.md")).toBe(
      "domain-modeling/SKILL.md",
    );
    expect(resourceBasename("/skills/demo/scripts/report.py")).toBe("report.py");
  });

  it("formats single-line and multi-line source ranges", () => {
    expect(sourceLines({ path: "SKILL.md", startLine: 12, endLine: 12 })).toBe("line 12");
    expect(sourceLines({ path: "SKILL.md", startLine: 12, endLine: 18 })).toBe("lines 12–18");
    expect(sourceRangeTag({ path: "SKILL.md", startLine: 12, endLine: 12 })).toBe("L12");
    expect(sourceRangeTag({ path: "SKILL.md", startLine: 12, endLine: 18 })).toBe("L12–18");
  });
});

describe("inspector links and roles", () => {
  const nodes = [node("a", "Gather", { kind: "skill" }), node("b", "Classify", { kind: "gate" })];
  const edges: SkillEdge[] = [
    { from: "a", to: "b", relationship: "inferred", label: "then" },
    { from: "a", to: "b", relationship: "inferred", label: "then" },
  ];

  it("returns structured incoming and outgoing links without duplicates", () => {
    expect(inspectorLinks(edges, nodes, "a", "out")).toEqual([
      { id: "b", label: "Classify", kind: "gate", branch: "then", inferred: true },
    ]);
    expect(inspectorLinks(edges, nodes, "b", "in")).toEqual([
      { id: "a", label: "Gather", kind: "skill", branch: "then", inferred: true },
    ]);
  });

  it("drops the file pill and keeps branch or block", () => {
    expect(inspectorRole(node("a", "Gather"))).toBeUndefined();
    expect(inspectorRole(node("g", "Check", { kind: "gate" }))).toBe("branch");
    expect(inspectorRole(node("b", "Template", { isBlock: true }))).toBe("block");
  });
});

describe("inspector source presentation", () => {
  it("hides summary when the source text already begins with it", () => {
    expect(distinctSummary("Read the ticket.", "Read the ticket.\n\nMore details.")).toBeUndefined();
    expect(distinctSummary("Short overview of the skill.", "# Heading\nFull body")).toBe(
      "Short overview of the skill.",
    );
  });

  it("chooses headings and plain code mode by node kind and file extension", () => {
    expect(sourceHeading(node("g", "Gate", { kind: "gate" }))).toBe("Branch rule");
    expect(
      sourceHeading(node("s", "Step", { source: { path: "SKILL.md", startLine: 1, endLine: 2 } })),
    ).toBe("Source instruction");
    expect(sourceHeading(node("f", "File"))).toBe("File preview");
    expect(isPlainCodeFile(node("py", "report.py", { path: "/skills/demo/scripts/report.py" }))).toBe(true);
    expect(
      isPlainCodeFile(
        node("s", "Run script", {
          path: "/skills/demo/scripts/report.py",
          source: { path: "/skills/demo/SKILL.md", startLine: 8, endLine: 8 },
        }),
      ),
    ).toBe(false);
  });
});
