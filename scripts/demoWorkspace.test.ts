import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { parseProcedure } from "../src/parseProcedure";
import {
  DEMO_SKILL,
  DEMO_STEP_LABEL,
  demoPlan,
  demoSkillFile,
  writeDemoWorkspace,
} from "./demoWorkspace";

const roots: string[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true });
});

describe("demoSkillFile", () => {
  it("places SKILL.md in the graphtale demo workspace", () => {
    expect(demoSkillFile("/tmp")).toBe(path.join("/tmp", "graphtale-demo-ws", ".cursor", "skills", "review-change", "SKILL.md"));
  });
});

describe("DEMO_SKILL", () => {
  it("includes the Compare edits step the recording opens", () => {
    expect(DEMO_SKILL).toContain("3. Compare edits");
    expect(DEMO_SKILL).toContain(DEMO_STEP_LABEL);
  });
});

describe("writeDemoWorkspace", () => {
  it("writes a partial review with From and Next around Gather files", () => {
    const parsed = parseWritten("review");
    expect(parsed.diagnosis.confidence).toBe("partial");
    expect(parsed.diagnosis.message).toMatch(/"if"/);
    const gather = nodeId(parsed.graph.nodes, "Gather files");
    const compare = nodeId(parsed.graph.nodes, "Compare edits");
    expect(parsed.graph.edges.some((edge) => edge.from === gather && edge.to === compare)).toBe(true);
  });

  it("writes a high-confidence Mermaid flowchart when asked", () => {
    const parsed = parseWritten("mermaid");
    expect(parsed.diagnosis.confidence).toBe("high");
    expect(parsed.diagnosis.message).toMatch(/Mermaid flowchart/);
    expect(demoPlan("mermaid").expectsDiagnosis).toBe(false);
    expect(demoPlan("review").expectsDiagnosis).toBe(true);
  });
});

function parseWritten(kind: "review" | "mermaid"): ReturnType<typeof parseProcedure> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "demo-ws-"));
  roots.push(dir);
  const workspace = writeDemoWorkspace(dir, kind);
  const skillRoot = path.join(workspace, ".cursor", "skills", "review-change");
  return parseProcedure({ skillRoot, catalog: [], homedir: dir });
}

function nodeId(nodes: { id: string; label: string }[], label: string): string {
  const node = nodes.find((item) => item.label.includes(label));
  if (!node) throw new Error(`missing demo step ${label}`);
  return node.id;
}
