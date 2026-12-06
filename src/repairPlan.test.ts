import { createHash } from "node:crypto";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, expect, it } from "vitest";
import { copyFixPrompt, parseProcedure } from "./parseProcedure";
import { DONE_BANNER } from "./repairPlan";
import { COPY_TEXT_LIMIT } from "./shared/protocol";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true });
});

function skill(files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "repair-plan-"));
  roots.push(root);
  for (const [name, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), body);
  }
  return root;
}

function parse(root: string) {
  return parseProcedure({ skillRoot: root, catalog: [], homedir: root });
}

function copied(root: string): string {
  return copyFixPrompt({ skillRoot: root, catalog: [], homedir: root });
}

function plan(files: Record<string, string>): string {
  return copied(skill(files));
}

const lanes = [
  "---", "name: lanes", "description: Two lanes.", "---", "", "# Lanes", "",
  "## Gate workflow (new art)", "", "1. Stop creating pixels.", "2. Write a handoff.", "   If docs/ is missing, use a temp path.", "3. Wait for sources, then the Integration lane.", "",
  "## Integration workflow", "", "1. Place sources.", "2. Run bake if present.", "3. Run audits.",
].join("\n");

it("reads suffix-workflow headings directly and names separate lists and conditional steps", () => {
  const { diagnosis } = parse(skill({ "SKILL.md": lanes }));
  expect(diagnosis.confidence).toBe("partial");
  expect(diagnosis.message).toContain("2 separate step lists (line 10, line 17)");
  expect(diagnosis.message).toContain("Conditional wording gives these steps no edge in or out");
});

it("plans a Mermaid flowchart TD block directly in SKILL.md for conditional/multi-list skills", () => {
  const prompt = plan({ "SKILL.md": lanes });
  expect(prompt).toContain("1. Insert the Mermaid `flowchart TD` block below after line 6 of SKILL.md");
  expect(prompt).toContain('- S2 (step at line 11, condition at line 12): "If docs/ is missing, use a temp path."');
  expect(prompt).toContain("The lists are not connected yet.");
  expect(prompt).toContain("```mermaid\nflowchart TD\n");
  expect(prompt).toContain("  S1 --> S2\n  S2 --> S3\n  S4 --> S5\n  S5 --> S6");
  expect(prompt).toContain("Background, only needed if the repair above does not fit. Options:");
});

it("numbers the plan without gaps", () => {
  const prompt = plan({ "SKILL.md": lanes });
  const steps = prompt.slice(prompt.indexOf("Repair (do exactly this):"), prompt.indexOf("Verify before")).match(/^\d+(?=\. )/gm) ?? [];
  expect(steps).toEqual(steps.map((_step, index) => String(index + 1)));
});

it("puts a verifier with the current SKILL.md hash in the plan", () => {
  const root = skill({ "SKILL.md": lanes });
  const hash = createHash("sha256").update(fs.readFileSync(path.join(root, "SKILL.md"))).digest("hex");
  const prompt = copied(root);
  expect(parse(root).diagnosis.fixPrompt).not.toContain("SKILL.md is now");
  expect(prompt).toContain(`SKILL.md is now ${hash}.`);
  expect(prompt).toContain("Copy the prompt again after editing SKILL.md.");
  expect(prompt).toContain("1. Only allowed changes: only SKILL.md changed, by adding the Mermaid flowchart block.");
  expect(prompt).toContain("4. Same meaning:");
});

it("reaches an explicit flow when the planned Mermaid flowchart is inserted in SKILL.md", () => {
  const text = ["# One", "", "## Process", "", "1. Plan the work.", "2. Build if approved.", "3. Ship."].join("\n");
  const root = skill({ "SKILL.md": text });
  expect(copied(root)).toContain("Insert the Mermaid `flowchart TD` block");
  const mermaid = [
    "```mermaid",
    "flowchart TD",
    '  S1["Plan the work"] -->|approved| S2["Build"]',
    '  S1 -->|not approved| S3["Ship"]',
    "  S2 --> S3",
    "```",
  ].join("\n");
  fs.writeFileSync(path.join(root, "SKILL.md"), text.replace("# One", `# One\n\n${mermaid}`));
  const { diagnosis } = parse(root);
  expect(diagnosis.confidence).toBe("high");
  expect(diagnosis.message).toContain(DONE_BANNER);
});

it("appends the Mermaid flowchart to an existing linked workflow file", () => {
  const prompt = plan({
    "SKILL.md": ["# Linked", "", "See [references/workflow.md](references/workflow.md).", "", "Rules."].join("\n"),
    "references/workflow.md": ["# Workflow", "", "## Gate", "", "1. Stop.", "2. Hand off if asked."].join("\n"),
  });
  expect(prompt).toContain("1. Insert the Mermaid `flowchart TD` block below at the end of references/workflow.md");
  expect(prompt).toContain('"Gate" (references/workflow.md line 3)');
  expect(prompt).toContain("only references/workflow.md changed, by adding the Mermaid flowchart block");
});

it("plans a heading rename for one plain list under an unrecognized heading", () => {
  const prompt = plan({ "SKILL.md": ["# Plain", "", "## Werkwijze", "", "1. Lees.", "2. Schrijf."].join("\n") });
  expect(prompt).toContain("1. In SKILL.md, change line 3 from `## Werkwijze` to `## Workflow: Werkwijze`. Change nothing else.");
  expect(prompt).toContain('Add "Werkwijze" to "steps" for that language in the languages file instead');
  expect(prompt).toContain("SKILL.md differs only on line 3, and only in its heading text");
});

it("quotes the unrecognized heading exactly as written", () => {
  const prompt = plan({ "SKILL.md": ["# Plain", "", "## Build `fast` **now**", "", "1. Plan.", "2. Ship."].join("\n") });
  expect(prompt).toContain("from `## Build `fast` **now**` to `## Workflow: Build `fast` **now**`");
});

it("leaves 3a and 3b unchained and asks how they relate", () => {
  const text = ["# Routes", "", "## 1. Prepare", "", "Read.", "", "## 3a. Form route", "", "Open the form.", "", "## 3b. API route", "", "Call the API if asked.", "", "## 4. Report", "", "Tell the user."].join("\n");
  const prompt = plan({ "SKILL.md": text });
  expect(prompt).toContain("- S2 and S3 (3a, 3b) share one step number.");
  expect(prompt).toContain("  S1 --> S2\n  S3 --> S4");
});

it("turns a list of questions into a diamond decision node", () => {
  const text = ["# Tree", "", "## Decision tree", "", "1. Sources exist? → Integration.", "2. New art? → Gate.", "", "## Gate workflow", "", "1. Stop.", "2. Hand off if asked."].join("\n");
  const prompt = plan({ "SKILL.md": text });
  expect(prompt).toContain('- S1 is the choice "Decision tree" (questions on lines 5, 6).');
  expect(prompt).toContain('  S1{"Decision tree"}');
});

it("tells Flow's warning apart from a missing order", () => {
  const root = skill({ "SKILL.md": ["# Fine", "", "## Workflow", "", "1. Plan.", "2. Build."].join("\n"), ".graphtale/languages.json": "{ broken" });
  const { diagnosis } = parse(root);
  expect(diagnosis.confidence).toBe("partial");
  const prompt = copied(root);
  expect(prompt).toContain("1. Flow already reads an explicit step order. Do not restructure the skill.");
  expect(prompt).not.toContain("Insert the Mermaid");
  expect(diagnosis.fixPrompt).not.toContain("Repair (do exactly this):");
});

it("repairs broken Mermaid flowcharts in place", () => {
  const text = ["# Flow", "", "```mermaid", "flowchart TD", "  A[Start] --> B[Check]", "  B --> A", "```"].join("\n");
  const prompt = plan({ "SKILL.md": text });
  expect(prompt).toContain("1. Open SKILL.md. Fix only the Mermaid flowchart nodes and arrows named under Observed");
  expect(prompt).toContain("only SKILL.md changed, and only inside its Mermaid flowchart block");
});

it("still repairs legacy P/N rows in the file that holds them", () => {
  const text = ["# Workflow", "", "```", "P   start     this loop", "N1  middle    this loop", "N2  end       this loop", "```", "", "```text", "P -> N1", "```"].join("\n");
  const prompt = plan({ "SKILL.md": text });
  expect(prompt).toContain("1. Open SKILL.md. Flow reads its legacy P/N rows, but not every row is connected.");
  expect(prompt).toContain("only SKILL.md changed, and only its workflow block");
});

it("does not hide a skill when its level-1 title contains a skip word", () => {
  const root = skill({ "SKILL.md": ["# Release notes", "", "## Process", "", "1. Collect.", "2. Write."].join("\n") });
  expect(parse(root).diagnosis.confidence).toBe("high");
});

it("inserts at the top when SKILL.md has no title or frontmatter", () => {
  const prompt = plan({ "SKILL.md": ["## Process", "", "1. Plan.", "2. Build if approved."].join("\n") });
  expect(prompt).toContain("Insert the Mermaid `flowchart TD` block below at the top of SKILL.md");
});

it("ignores a # line inside a code fence when placing the Mermaid block", () => {
  const prompt = plan({ "SKILL.md": ["```bash", "# not a title", "```", "", "# Real title", "", "## Process", "", "1. Plan.", "2. Build if approved."].join("\n") });
  expect(prompt).toContain("Insert the Mermaid `flowchart TD` block below after line 5 of SKILL.md");
});

it("keeps line numbers right for CRLF files", () => {
  const prompt = plan({ "SKILL.md": lanes.replace(/\n/g, "\r\n") });
  expect(prompt).toContain("Insert the Mermaid `flowchart TD` block below after line 6 of SKILL.md");
  expect(prompt).toContain("- S2 (step at line 11, condition at line 12)");
});

it("asks whether a prose skill has an order and verifies only if it edits", () => {
  const prompt = plan({ "SKILL.md": ["# Mode", "", "## Rules", "", "Be brief.", "", "## Persistence", "", "Stay on."].join("\n") });
  expect(prompt).toContain("2. Ask the user one question: does this skill run its parts in a fixed order?");
  expect(prompt).toContain("If you edit anything, verify before you show the diff:");
});

it("keeps a router a valid shape and offers its lists only on request", () => {
  const text = ["# Router", "", "| Verb | File |", "| --- | --- |", "| day | [day](recipes/day.md) |", "| week | [week](recipes/week.md) |", "", "## Limits", "", "1. Never send mail.", "2. Never delete."].join("\n");
  const prompt = plan({ "SKILL.md": text, "recipes/day.md": "Day.", "recipes/week.md": "Week." });
  expect(prompt).toContain("The skill routes to separate files. That is a valid shape");
  expect(prompt).toContain('ask whether one of these step lists is that order: "Limits" (SKILL.md line 8)');
});

it("names scripts the skill already has", () => {
  const prompt = plan({ "SKILL.md": lanes, "create-pr.sh": "echo", "scripts/bake.mjs": "" });
  expect(prompt).toContain("(this skill has: create-pr.sh, scripts/bake.mjs)");
});

it("adds no plan when Flow is already explicit", () => {
  const prompt = plan({ "SKILL.md": ["# Fine", "", "## Workflow", "", "1. Plan.", "2. Build."].join("\n") });
  expect(prompt).not.toContain("Repair (do exactly this):");
});

it("reads Step-numbered headings directly as an explicit flow", () => {
  const { diagnosis } = parse(skill({ "SKILL.md": ["# Steps", "", "## Workflow", "", "### Step 1: Read", "", "Read it.", "", "### Step 2: Write", "", "Write it."].join("\n") }));
  expect(diagnosis.confidence).toBe("high");
});

it("does not count a list introduced as an example", () => {
  const { diagnosis } = parse(skill({ "SKILL.md": ["# Ex", "", "## Notes on use", "", "Text.", "", "## Usage tips", "", "For example:", "1. Read.", "2. Write."].join("\n") }));
  expect(diagnosis.message).not.toContain("step lists under headings");
});

it("keeps every numbered heading, even one with a skip word", () => {
  const text = ["# Pick", "", "## Process", "", "### 1. Read", "", "Read.", "", "### 2. Pick options", "", "Pick if needed.", "", "### 3. Write", "", "Write.", "", "### 4. Ship", "", "Ship."].join("\n");
  const prompt = plan({ "SKILL.md": text });
  expect(prompt).toContain('"Process" (SKILL.md line 3): S1 to S4');
  expect(prompt).toContain('  S2["Pick options"]');
});

it("keeps the fix prompt under the copy limit for a large skill", () => {
  const sections = Array.from({ length: 30 }, (_value, s) => [`## Part ${String(s)} process`, "", ...Array.from({ length: 25 }, (_v, i) => `${String(i + 1)}. Do item ${String(i)} of part ${String(s)} if the earlier item has finished and the data is valid.`), ""].join("\n"));
  const prompt = plan({ "SKILL.md": ["# Big", "", ...sections].join("\n") });
  expect(prompt.length).toBeLessThanOrEqual(COPY_TEXT_LIMIT);
  expect(prompt).toContain("Shows the first 60 of");
});

it("has the model back up the real skill folder outside every skills folder before editing", () => {
  const root = skill({ "SKILL.md": lanes });
  const prompt = copied(root);
  const folder = fs.realpathSync(root);
  const target = path.join(root, ".graphtale", "backups", "lanes");
  expect(prompt).toContain("Backup (make it yourself before you change any file; do not ask the user to do it):");
  expect(prompt).toContain(`mkdir -p '${target}' && cp -R '${folder}' '${target}'/$(date +%Y%m%d-%H%M%S)`);
  expect(prompt).toContain(`Copy-Item -Recurse '${folder}'`);
  expect(prompt).toContain("Never put the backup inside a skills folder or the skill itself.");
  expect(prompt.indexOf("Backup (make it yourself")).toBeLessThan(prompt.indexOf("Repair (do exactly this):"));
});

it("gives the backup folder a name that is safe on every platform", () => {
  const prompt = plan({ "SKILL.md": ["---", "name: My Skill (v2)!", "description: Spaces.", "---", "", "# Odd", "", "## Process", "", "1. Plan.", "2. Build if ready."].join("\n") });
  expect(prompt).toContain(path.join(".graphtale", "backups", "my-skill-v2"));
});
