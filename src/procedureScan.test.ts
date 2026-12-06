import { expect, it } from "vitest";
import { ENGLISH } from "./procedureVocabulary";
import { conditionalWord, scanGroups } from "./procedureScan";

it("reads a numbered list under a workflow heading", () => {
  const groups = scanGroups("## Workflow\n1. Read the file.\n2. Write the file.\n", "SKILL.md", ENGLISH);
  expect(groups).toHaveLength(1);
  expect(groups[0]?.kind).toBe("numbered list");
  expect(groups[0]?.steps.map((step) => step.title)).toEqual(["Read the file.", "Write the file."]);
});

it("reads Markdown checklists under a step section", () => {
  const groups = scanGroups("## Checklist\n- [ ] Run tests\n- [x] Verify bundle\n", "SKILL.md", ENGLISH);
  expect(groups).toHaveLength(1);
  expect(groups[0]?.kind).toBe("checklist");
  expect(groups[0]?.steps.map((step) => [step.display, step.title])).toEqual([
    ["1", "Run tests"],
    ["2", "Verify bundle"],
  ]);
});

it("reads Step and Phase headings directly", () => {
  const text = "## Workflow\n### Step 1: Read\n### Step 2: Write\n";
  const groups = scanGroups(text, "SKILL.md", ENGLISH);
  expect(groups).toHaveLength(1);
  expect(groups[0]?.stepLike).toBe(true);
  expect(groups[0]?.steps.map((step) => [step.display, step.title])).toEqual([
    ["1", "Read"],
    ["2", "Write"],
  ]);
});

it("does not skip the skill when the level-1 document title contains a skip word", () => {
  const text = "# Release notes\n\n## Process\n1. Collect PRs.\n2. Write summary.\n";
  const groups = scanGroups(text, "SKILL.md", ENGLISH);
  expect(groups).toHaveLength(1);
  expect(groups[0]?.steps.map((step) => step.title)).toEqual(["Collect PRs.", "Write summary."]);
});

it("skips a numbered list under Notes", () => {
  expect(scanGroups("## Notes\n1. An aside.\n", "SKILL.md", ENGLISH)).toEqual([]);
});

it("reads a list under any heading when every section is requested", () => {
  const groups = scanGroups("## Custom\n1. Do the work.\n", "SKILL.md", ENGLISH, { everySection: true });
  expect(groups[0]?.steps[0]?.title).toBe("Do the work.");
});

it("names the conditional word and the line it is on", () => {
  const groups = scanGroups("## Workflow\n1. Stop if empty.\n", "SKILL.md", ENGLISH);
  expect(groups).toHaveLength(1);
  expect(conditionalWord(groups[0].steps[0])).toEqual({ word: "if", line: 2 });
});
