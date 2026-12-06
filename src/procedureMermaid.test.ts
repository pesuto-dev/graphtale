import { describe, expect, it } from "vitest";
import { extractMermaid } from "./procedureMermaid";
import { parseProcedure } from "./parseProcedure";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach } from "vitest";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true });
});

function skillDir(files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mermaid-skill-"));
  roots.push(root);
  for (const [name, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), body);
  }
  return root;
}

describe("extractMermaid", () => {
  it("parses flowchart TD nodes, gates, labelled branches, chains, and dashed edges", () => {
    const md = [
      "# Review",
      "",
      "```mermaid",
      "flowchart TD",
      '  A["Read request (input)"] --> B{Valid?}',
      "  B -->|yes| C[Run scripts/check.py] --> D([Done])",
      "  B -.->|fallback| E[Ask user]",
      "```",
    ].join("\n");
    const found = extractMermaid(md, "/skills/review/SKILL.md");
    expect(found).toBeDefined();
    expect(found?.sourceKind).toBe("Mermaid flowchart");
    expect(found?.relationships).toBe("explicit");
    expect(found?.steps.map((s) => [s.display, s.title, Boolean(s.isGate)])).toEqual([
      ["A", "Read request (input)", false],
      ["B", "Valid?", true],
      ["C", "Run scripts/check.py", false],
      ["D", "Done", false],
      ["E", "Ask user", false],
    ]);
    expect(found?.links.map((l) => [l.from, l.to, l.label, Boolean(l.inferred)])).toEqual([
      [0, 1, undefined, false],
      [1, 2, "yes", false],
      [2, 3, undefined, false],
      [1, 4, "fallback", true],
    ]);
  });

  it("ignores non-flowchart Mermaid diagrams and diagrams under skip sections", () => {
    const sequence = "# API\n\n```mermaid\nsequenceDiagram\n  A->>B: hello\n```\n";
    expect(extractMermaid(sequence, "SKILL.md")).toBeUndefined();

    const underExamples = "# Guide\n\n## Examples\n\n```mermaid\nflowchart TD\n  A --> B\n```\n";
    expect(extractMermaid(underExamples, "SKILL.md")).toBeUndefined();
  });

  it("supports subgraphs, ampersand fan-out/join, and inline edge labels", () => {
    const md = [
      "```mermaid",
      "graph LR",
      "  subgraph Prep",
      "    A[Read] -- ready --> B[Lint] & C[Test]",
      "  end",
      "  B & C --> D[Ship]",
      "```",
    ].join("\n");
    const found = extractMermaid(md, "SKILL.md");
    expect(found?.relationships).toBe("explicit");
    expect(found?.steps.map((s) => s.title)).toEqual(["Read", "Lint", "Test", "Ship"]);
    expect(found?.links).toHaveLength(4);
    expect(found?.links[0]?.label).toBe("ready");
  });
});

it("reads quoted pipe labels that contain a vertical bar", () => {
  const md = [
    "```mermaid",
    "flowchart TD",
    '  A{Pick} -->|"Bug | Change"| B[Inspect]',
    "  A -->|Question| C[Answer]",
    "```",
  ].join("\n");
  const found = extractMermaid(md, "SKILL.md");
  expect(found?.links.map((l) => [l.from, l.to, l.label])).toEqual([
    [0, 1, "Bug | Change"],
    [0, 2, "Question"],
  ]);
});

describe("extractMermaid diagnostics and integration", () => {
  it("reports cycles and self-loops while keeping the rest of the DAG", () => {
    const md = [
      "```mermaid",
      "flowchart TD",
      "  A[Start] --> B[Check]",
      "  B --> A",
      "  B --> B",
      "```",
    ].join("\n");
    const found = extractMermaid(md, "SKILL.md");
    expect(found?.relationships).toBe("unresolved");
    expect(found?.findings).toEqual([
      "Cycle A->B->A; omitted edge B->A.",
      "Self-loop B on line 5.",
    ]);
    expect(found?.links).toHaveLength(1);
  });

  it("links bundled scripts to resourcePath and wins over prose lists in SKILL.md", () => {
    const root = skillDir({
      "SKILL.md": [
        "---",
        "name: deploy-check",
        "description: Checks a deploy.",
        "---",
        "# Deploy check",
        "",
        "```mermaid",
        "flowchart TD",
        '  S1["Inspect diff"] --> S2{"Tests pass?"}',
        '  S2 -->|yes| S3["Run scripts/deploy.sh"]',
        '  S2 -->|no| S4["Report failure"]',
        "```",
        "",
        "## Workflow",
        "1. Inspect diff.",
        "2. Run scripts/deploy.sh if tests pass.",
      ].join("\n"),
      "scripts/deploy.sh": "#!/bin/sh\necho ok\n",
    });
    const result = parseProcedure({ skillRoot: root, catalog: [], homedir: root });
    expect(result.diagnosis.confidence).toBe("high");
    expect(result.diagnosis.message).toContain("Mermaid flowchart");
    const gate = result.graph.nodes.find((n) => n.id === "step:S2");
    const script = result.graph.nodes.find((n) => n.id === "step:S3");
    expect(gate?.kind).toBe("gate");
    expect(script?.kind).toBe("script");
    expect(script?.resourcePath).toBe(path.join(root, "scripts", "deploy.sh"));
  });
});
