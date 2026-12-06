import * as fs from "node:fs";
import * as path from "node:path";

export const DEMO_WORKSPACE_NAME = "graphtale-demo-ws";
export const DEMO_STEP_LABEL = "Gather files";
export const DEMO_NEXT_LABEL = "Compare edits";

/** Numbered review with one conditional step, so Flow shows the diagnosis strip and From/Next. */
export const DEMO_SKILL = `---
name: review-change
description: Review a change using its source evidence.
---

## Instructions

1. Read request

2. Gather files

3. Compare edits

4. Check evidence if the diff is unclear

5. Write findings

6. Return review
`;

/** High-confidence Mermaid flowchart. Used only when demo:gif is passed --mermaid. */
export const DEMO_MERMAID_SKILL = [
  "---",
  "name: review-change",
  "description: Review a change using a Mermaid flowchart.",
  "---",
  "",
  "# Review change",
  "",
  "```mermaid",
  "flowchart TD",
  '  A["Read request"] --> B["Gather files"]',
  '  B --> C["Compare edits"]',
  '  C --> D["Write findings"]',
  "```",
  "",
].join("\n");

export type DemoKind = "review" | "mermaid";

export interface DemoPlan {
  kind: DemoKind;
  expectsDiagnosis: boolean;
  stepLabel: string;
  nextLabel: string;
}

export function demoPlan(kind: DemoKind): DemoPlan {
  return {
    kind,
    expectsDiagnosis: kind === "review",
    stepLabel: DEMO_STEP_LABEL,
    nextLabel: DEMO_NEXT_LABEL,
  };
}

export function demoSkill(kind: DemoKind): string {
  if (kind === "mermaid") return DEMO_MERMAID_SKILL;
  return DEMO_SKILL;
}

/** Example skill the recorder writes under {tmpdir}/graphtale-demo-ws. */
export function demoSkillFile(tmpdir: string): string {
  return path.join(demoWorkspaceDir(tmpdir), ".cursor", "skills", "review-change", "SKILL.md");
}

export function demoWorkspaceDir(tmpdir: string): string {
  return path.join(tmpdir, DEMO_WORKSPACE_NAME);
}

/** Writes the example skill and returns the workspace folder VS Code should open. */
export function writeDemoWorkspace(tmpdir: string, kind: DemoKind): string {
  const file = demoSkillFile(tmpdir);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, demoSkill(kind), "utf8");
  return demoWorkspaceDir(tmpdir);
}
