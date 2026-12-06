import { expect, it } from "vitest";
import type { NumberedList } from "./procedureLists";
import { DONE_BANNER, renderSteps, workflowSteps } from "./repairWorkflow";

function lists(): NumberedList[] {
  return [{
    heading: "Process",
    raw: "Process",
    line: 3,
    level: 2,
    recognized: true,
    fromHeadings: false,
    stepLike: false,
    read: true,
    decision: false,
    items: [
      { number: "1", title: "Read the file", line: 5 },
      { number: "2", title: "Write if asked", line: 6, condition: "if asked", conditionLine: 6 },
    ],
  }];
}

function planned(file: string, insertAfter?: number): { steps: string; skeleton: string } {
  const { steps, skeleton } = workflowSteps({
    skillName: "demo",
    skillRoot: "/missing-skill-root",
    lists: lists(),
    listFile: "SKILL.md",
    target: { file, ...(insertAfter === undefined ? {} : { insertAfter }) },
  });
  return { steps: renderSteps(steps).join("\n"), skeleton: skeleton.join("\n") };
}

it("numbers a step and indents its detail", () => {
  expect(renderSteps([{ text: "Do the work.", sub: ["Keep the meaning."] }])).toEqual([
    "1. Do the work.",
    "   Keep the meaning.",
  ]);
});

it("inserts a standard Mermaid flowchart TD block into SKILL.md after the title", () => {
  const { steps, skeleton } = planned("SKILL.md", 4);
  expect(steps).toContain("1. Insert the Mermaid `flowchart TD` block below after line 4 of SKILL.md");
  expect(steps).toContain(`Done when the Flow banner says: "${DONE_BANNER}"`);
  expect(skeleton).toContain("```mermaid\nflowchart TD");
  expect(skeleton).toContain('  S1["Read the file"]');
  expect(skeleton).toContain("  S1 --> S2");
});

it("appends to an existing workflow file when one is already linked", () => {
  const { steps } = planned("references/workflow.md");
  expect(steps).toContain("Insert the Mermaid `flowchart TD` block below at the end of references/workflow.md");
});

it("names a conditional step and its line", () => {
  const { steps } = planned("SKILL.md", 1);
  expect(steps).toContain('- S2 (step at line 6, condition at line 6): "if asked"');
});
