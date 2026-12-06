import { describe, expect, it } from "vitest";
import { emptyDiagnosis } from "@shared/protocol";
import { diagnosisFindings, diagnosisLead } from "./diagnosisStrip";

const headings = [
  "heuristic: headings, no order.",
  'SKILL.md has numbered lists under headings Flow does not read as steps: "Offer ADRs sparingly" (line 66, 3 items).',
  'A step heading must start with a recognized name, for example "Workflow: …".',
  "No edge between these steps states an execution order.",
].join(" ");

describe("diagnosis lead", () => {
  it("names an unordered heading flow without the parser mark", () => {
    const lead = diagnosisLead({ ...emptyDiagnosis(), confidence: "partial", message: headings });
    expect(lead.title).toBe("Order is inferred");
    expect(lead.detail).toMatch(/Dashed lines are not an execution order/);
    expect(lead.detail).not.toMatch(/heuristic/);
  });

  it("uses the same order warning for a router skill", () => {
    const lead = diagnosisLead({
      ...emptyDiagnosis(),
      confidence: "partial",
      message: "router: routes to files, no order. SKILL.md routes to 2 separate files (from line 4) and has no numbered top-level steps.",
    });
    expect(lead.title).toBe("Order is inferred");
    expect(lead.detail).toMatch(/routes to files/);
  });

  it("keeps the generic partial title for other gaps", () => {
    const lead = diagnosisLead({ ...emptyDiagnosis(), confidence: "partial", message: "Duplicate step id N1 on lines 3 and 5." });
    expect(lead.title).toBe("Partial flow");
    expect(lead.detail).toMatch(/incomplete/i);
  });

  it("keeps the none title when no structure was found", () => {
    const lead = diagnosisLead(emptyDiagnosis());
    expect(lead.title).toMatch(/No supported step structure detected/);
  });
});

describe("diagnosis findings", () => {
  it("drops the heading mark and keeps the remaining sentences", () => {
    const findings = diagnosisFindings(headings);
    expect(findings).toHaveLength(3);
    expect(findings[0]).toMatch(/line 66/);
    expect(findings.join(" ")).not.toMatch(/heuristic/);
  });

  it("splits a plain partial message into sentences", () => {
    expect(diagnosisFindings("Duplicate step id N1 on lines 3 and 5. Arrow to missing id N9.")).toEqual([
      "Duplicate step id N1 on lines 3 and 5.",
      "Arrow to missing id N9.",
    ]);
  });
});
