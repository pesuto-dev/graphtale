import { createHash } from "node:crypto";
import * as path from "node:path";
import { numberedLists, titleLine, type NumberedList } from "./procedureLists";
import type { Vocabulary } from "./procedureVocabulary";
import { backupSteps } from "./repairBackup";
import { ownershipFacts } from "./repairOwnership";
import { DONE_BANNER, renderSteps, workflowSteps, type PlanStep } from "./repairWorkflow";
import type { CatalogSkill } from "./shared/protocol";

export { DONE_BANNER } from "./repairWorkflow";

/** What produced the diagnosis, so the plan targets the file Flow actually read. */
export interface RepairOrigin {
  shape: "steps" | "mermaid" | "pn" | "router" | "headings" | "linked" | "none";
  /** Absolute path of the file Flow read. */
  sourcePath: string;
  sourceText: string;
  /** Flow read an explicit order; only warnings keep it partial. */
  explicit: boolean;
  /** The diagnosis names what is wrong (Mermaid or P/N findings). */
  named: boolean;
  /** Step lists of the source file when the caller already scanned it. */
  lists?: NumberedList[];
}

/** The plan, and a shorter one without the skeleton for prompts that would pass the copy limit. */
export interface RepairPlanText { full: string; compact: string }

export interface RepairInput {
  skillName: string;
  skillRoot: string;
  skillFile: string;
  skillText: string;
  vocabulary: Vocabulary;
  catalog: CatalogSkill[];
  homedir: string;
  origin: RepairOrigin;
  /** An existing workflow.md among the instruction files, absolute. */
  workflowFile?: string;
  /**
   * SKILL.md text `readTextFile` already returned, only when that read was a
   * complete regular file. Omitted when the file was missing, not regular, or truncated.
   */
  skillHashText?: string;
}

type Change =
  | { kind: "none" }
  | { kind: "line"; file: string; line: number }
  | { kind: "mermaid-add"; target: string; listFile: string }
  | { kind: "mermaid-fix"; file: string }
  | { kind: "pn"; file: string }
  | { kind: "agreed" };

interface Recipe { steps: PlanStep[]; after?: string[]; change: Change }

/**
 * One concrete repair for this skill, using standard Markdown or Mermaid.
 * docs/skill-standard.md documents how Graphtale reads agentskills.io skills.
 */
export function repairPlan(input: RepairInput): RepairPlanText {
  const facts = ownershipFacts(input);
  const recipe = chooseRecipe(input);
  const check = verifier(input, recipe.change);
  const body = [
    ...facts, ...(facts.length > 0 ? [""] : []),
    ...backupSteps(input), "",
    "Repair (do exactly this):",
    ...renderSteps(recipe.steps),
    ...(check.length > 0 ? ["", ...check] : []),
  ];
  const skeleton = recipe.after ?? [];
  const compact = skeleton.length > 0
    ? [...body, "", "The Mermaid skeleton is left out because this skill is large. Write one node per step from the lists named above in a standard `flowchart TD` block."]
    : body;
  return { full: [...body, ...(skeleton.length > 0 ? ["", ...skeleton] : [])].join("\n"), compact: compact.join("\n") };
}

function chooseRecipe(input: RepairInput): Recipe {
  const { origin } = input;
  if (origin.explicit) return warningRecipe();
  if (origin.shape === "mermaid") return mermaidFixRecipe(relative(input, origin.sourcePath), origin.named);
  if (origin.shape === "pn") return pnRecipe(relative(input, origin.sourcePath), origin.named);
  const { lists, file } = listsFor(input);
  if (origin.shape === "router") return routerRecipe(lists, file);
  if (lists.length === 0) return askRecipe("The skill has no numbered steps or checklists. It may be a reference or a mode skill, which has no fixed order.");
  const single = renameCandidate(lists);
  return single ? renameRecipe(single, file) : mermaidAddRecipe(input, lists, file);
}

function warningRecipe(): Recipe {
  return { change: { kind: "none" }, steps: [
    { text: "Flow already reads an explicit step order. Do not restructure the skill." },
    { text: "Fix only the warning in Observed and Also observed, for example the languages file, the frontmatter, or a file Flow could not read." },
    { text: "Show the diff and wait for approval. Done when the warning no longer appears in the Flow banner." },
  ] };
}

function mermaidFixRecipe(file: string, named: boolean): Recipe {
  const fix = named
    ? `Open ${file}. Fix only the Mermaid flowchart nodes and arrows named under Observed (for example cycles or self-loops). Do not add or remove steps.`
    : `Open ${file}. Flow reads the Mermaid flowchart, but not every node is connected. Add the missing arrows stated in the skill's text so every node is connected. Where the text does not say, ask the user.`;
  return { change: { kind: "mermaid-fix", file }, steps: [
    { text: fix },
    { text: `Run the checks below, then show the diff and wait for approval. Done when the Flow banner says: "${DONE_BANNER}"` },
  ] };
}

function pnRecipe(file: string, named: boolean): Recipe {
  const fix = named
    ? `Open ${file}. Fix only the rows and arrows named under Observed (or replace the legacy P/N block with a standard Mermaid flowchart TD block). Do not add or remove steps.`
    : `Open ${file}. Flow reads its legacy P/N rows, but not every row is connected. Connect the remaining rows as stated in the skill's text (or convert the block to a standard Mermaid flowchart TD block). Where the text does not say, ask the user.`;
  return { change: { kind: "pn", file }, steps: [
    { text: fix },
    { text: `Run the checks below, then show the diff and wait for approval. Done when the Flow banner says: "${DONE_BANNER}"` },
  ] };
}

function askRecipe(
  shape: string,
  ifYes = "If yes: ask the user for the order, then add a numbered list under `## Workflow` or a standard Mermaid `flowchart TD` block in SKILL.md (see docs/skill-standard.md). Do not guess the order from the headings.",
): Recipe {
  return { change: { kind: "agreed" }, steps: [
    { text: shape },
    { text: "Ask the user one question: does this skill run its parts in a fixed order?" },
    { text: "If no: change nothing. Tell the user the banner is informational for this skill." },
    { text: ifYes },
  ] };
}

function routerRecipe(lists: NumberedList[], file: string): Recipe {
  const shape = "The skill routes to separate files. That is a valid shape: each route is its own branch.";
  const plain = lists.filter((list) => !list.fromHeadings && list.level > 0);
  if (plain.length === 0) return askRecipe(shape);
  const named = plain.map((list) => `"${list.raw}" (${file} line ${String(list.line)})`).join(", ");
  return askRecipe(shape, `If yes: ask whether one of these step lists is that order: ${named}. If it is, change only its heading so it starts with "Workflow: ". Otherwise ask the user for the order. Do not guess it.`);
}

function renameRecipe(list: NumberedList, file: string): Recipe {
  const level = "#".repeat(list.level);
  return { change: { kind: "line", file, line: list.line }, steps: [
    { text: `In ${file}, change line ${String(list.line)} from \`${level} ${list.raw}\` to \`${level} Workflow: ${list.raw}\`. Change nothing else.`, sub: [
      `If that heading is not English and the user wants to keep it, do not edit the skill. Add "${list.raw}" to "steps" for that language in the languages file instead (format under option B).`,
    ] },
    { text: `Run the checks below, then show the diff and wait for approval. Done when the Flow banner says: "${DONE_BANNER}"` },
  ] };
}

function mermaidAddRecipe(input: RepairInput, lists: NumberedList[], listFile: string): Recipe {
  const workflowFile = input.workflowFile;
  const targetFile = workflowFile !== undefined ? relative(input, workflowFile) : "SKILL.md";
  const insertAfter = workflowFile !== undefined ? undefined : titleLine(input.skillText, input.vocabulary);
  const { steps, skeleton } = workflowSteps({
    skillName: input.skillName,
    skillRoot: input.skillRoot,
    lists,
    listFile,
    target: { file: targetFile, insertAfter },
  });
  return { steps, after: skeleton, change: { kind: "mermaid-add", target: targetFile, listFile } };
}

/** Lists from the file Flow read, falling back to SKILL.md when that file has none. */
function listsFor(input: RepairInput): { lists: NumberedList[]; file: string } {
  const { origin } = input;
  if (origin.lists && origin.lists.length > 0) return { lists: origin.lists, file: relative(input, origin.sourcePath) };
  const fromSource = origin.sourcePath === input.skillFile ? [] : numberedLists(origin.sourceText, input.vocabulary);
  if (fromSource.length > 0) return { lists: fromSource, file: relative(input, origin.sourcePath) };
  return { lists: numberedLists(input.skillText, input.vocabulary), file: "SKILL.md" };
}

/** One plain list under an unrecognized heading only needs that heading renamed. */
function renameCandidate(lists: NumberedList[]): NumberedList | undefined {
  const single = lists.length === 1 ? lists[0] : undefined;
  if (!single || single.read || single.recognized || single.fromHeadings || single.level === 0) return undefined;
  return single.items.some((item) => item.condition) ? undefined : single;
}

function relative(input: RepairInput, file: string): string {
  return path.relative(input.skillRoot, file).split(path.sep).join("/");
}

const MERMAID_CHECKS = [
  "Format: valid ```mermaid fence starting with `flowchart TD`, outside skip sections (Examples, Notes, Reference). Quote node labels that contain parentheses or special characters.",
  "Graph: every node id is unique and appears in at least one arrow, with no cycles or self-loops.",
];

/** Checks the repairing model runs on its own result; a second agent may run them independently. */
function verifier(input: RepairInput, change: Change): string[] {
  if (change.kind === "none") return [];
  return [
    change.kind === "agreed" ? "If you edit anything, verify before you show the diff:" : "Verify before you show the diff. Run every check; if one fails, fix it and run all checks again.",
    "If you can start a second agent or reviewer, let it run these checks on your result independently.",
    `0. Before you edit, record the SHA-256 of every file in the skill folder (macOS/Linux: shasum -a 256 <file>; Windows: Get-FileHash <file>). SKILL.md is now ${fileHash(input.skillHashText) ?? "(unreadable)"}. Copy the prompt again after editing SKILL.md.`,
    ...changeChecks(change),
  ];
}

function changeChecks(change: Exclude<Change, { kind: "none" }>): string[] {
  const trace = (file: string): string => `Same meaning: in your reply, give for each node and each arrow label the line in ${file} it comes from. Remove anything you cannot trace to a line: that is new work, and agents would now follow it.`;
  const mermaid = MERMAID_CHECKS.map((check, index) => `${String(index + 2)}. ${check}`);
  switch (change.kind) {
    case "line":
      return [`1. Only allowed changes: ${change.file} differs only on line ${String(change.line)}, and only in its heading text. If you used the languages file instead, no file in the skill folder changed. Every other file still has its recorded hash.`];
    case "agreed":
      return ["1. Only the changes the user agreed to; every other file still has its recorded hash.", `2. ${trace("the skill")}`];
    case "pn":
      return [`1. Only allowed changes: only ${change.file} changed, and only its workflow block.`, `2. ${trace("the skill")}`];
    case "mermaid-fix":
      return [`1. Only allowed changes: only ${change.file} changed, and only inside its Mermaid flowchart block.`, ...mermaid, `4. ${trace("the skill")}`];
    case "mermaid-add":
      return [`1. Only allowed changes: only ${change.target} changed, by adding the Mermaid flowchart block. Every other file still has its recorded hash. Show this with a diff.`, ...mermaid, `4. ${trace(change.listFile)}`];
  }
}

/** SHA-256 of text already read. No second read, so a device or a huge file cannot hang the host. */
function fileHash(text: string | undefined): string | undefined {
  if (text === undefined) return undefined;
  return createHash("sha256").update(text).digest("hex");
}
