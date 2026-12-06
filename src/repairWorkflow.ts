import * as fs from "node:fs";
import * as path from "node:path";
import type { ListItem, NumberedList } from "./procedureLists";

export const DONE_BANNER = "The ordered steps are stated in the source.";

const SCRIPT_FILE = /\.(?:sh|bash|ps1|py|mjs|cjs|js|ts)$/i;
const MAX_SCRIPTS = 8;
// Keeps the fix prompt well under the copy limit for large skills.
const MAX_ROWS = 60;
const MAX_CONDITIONS = 12;

/** One numbered instruction of a plan, with optional indented details. */
export interface PlanStep { text: string; sub?: string[] }

export function renderSteps(steps: PlanStep[]): string[] {
  return steps.flatMap((step, index) => [`${String(index + 1)}. ${step.text}`, ...(step.sub ?? []).map((line) => `   ${line}`)]);
}

export interface WorkflowArgs {
  skillName: string;
  skillRoot: string;
  lists: NumberedList[];
  /** Where the lists are, relative to the skill folder. */
  listFile: string;
  /** The file where the Mermaid flowchart will be added (SKILL.md or an existing workflow.md). */
  target: { file: string; insertAfter?: number };
}

interface Row { id: string; list: NumberedList; item: ListItem }

export function workflowSteps(args: WorkflowArgs): { steps: PlanStep[]; skeleton: string[] } {
  const rows = assignIds(args.lists);
  const conditional = rows.filter((row) => row.item.condition && !row.list.decision);
  const sources = args.lists.map((list) => `"${list.heading}" (${args.listFile} line ${String(list.line)}): ${rangeOf(rows, list)}`).join("; ");
  const steps: PlanStep[] = [
    { text: writeInstruction(args), sub: [`Nodes come from these step lists: ${sources}.`, "Keep all existing prose and instructions unchanged."] },
    { text: "Drop a whole list, with its nodes and arrows, when it holds rules, principles, pitfalls, output sections or examples instead of actions. Keep a step that is an action, even when it says \"do not\"." },
    { text: `Shorten node labels if helpful, and keep labels inside quotes when they contain punctuation or parentheses. Reference any bundled script the step already calls${scriptHint(args.skillRoot)}.`, sub: [
      "Use `S1[\"Label\"]` for regular steps and `S1{\"Question?\"}` for decisions/branches.",
    ] },
    ...branchSteps(rows, conditional, args.lists),
    { text: "Every node must appear in at least one arrow, and avoid cycles. Arrow labels use `-->|condition|` and may use any words, including if and unless." },
    { text: "If you cannot ask the user (for example in an unattended run), stop and report the question instead of guessing." },
    { text: `Run the checks below, then show the diff and wait for approval. Done when the Flow banner says: "${DONE_BANNER}"` },
  ];
  return { steps, skeleton: skeleton(args, rows) };
}

function writeInstruction(args: WorkflowArgs): string {
  const where = args.target.insertAfter === undefined
    ? `at the end of ${args.target.file}`
    : args.target.insertAfter === 0
      ? `at the top of ${args.target.file}`
      : `after line ${String(args.target.insertAfter)} of ${args.target.file}`;
  return `Insert the Mermaid \`flowchart TD\` block below ${where} (with a blank line before and after).`;
}

function branchSteps(rows: Row[], conditional: Row[], lists: NumberedList[]): PlanStep[] {
  const steps: PlanStep[] = [];
  if (conditional.length > 0) {
    steps.push({
      text: "These steps have conditional wording. When the condition decides whether the step runs, put it on the incoming arrow as `S1 -->|condition| S2` and add an arrow around the step with the opposite condition. A condition inside a step (such as a fallback detail) needs no extra arrow.",
      sub: [
        ...conditional.slice(0, MAX_CONDITIONS).map((row) => `- ${row.id} (step at line ${String(row.item.line)}, condition at line ${String(row.item.conditionLine ?? row.item.line)}): "${row.item.condition ?? ""}"`),
        ...(conditional.length > MAX_CONDITIONS ? [`- and ${String(conditional.length - MAX_CONDITIONS)} more: ${conditional.slice(MAX_CONDITIONS).map((row) => row.id).join(", ")}. Read their text in the skill the same way.`] : []),
      ],
    });
  }
  const special = [...alternatives(rows), ...decisions(rows)];
  if (special.length > 0) steps.push({ text: "Branches already visible in the lists:", sub: special });
  if (lists.length > 1) {
    steps.push({ text: "The lists are not connected yet. Find the sentence in the skill that says how one list leads to another, and add a labelled arrow. When two lists are alternative modes of the whole skill (for example first run vs incremental run), do not chain them: start with a decision node `S0{\"Choose mode\"}` pointing to the first step of each mode. If the skill does not say how lists connect, ask the user. Do not guess." });
  }
  return steps;
}

function alternatives(rows: Row[]): string[] {
  return rows.flatMap((row, index) => {
    const next = rows.at(index + 1);
    if (!next || !siblings(row, next)) return [];
    return [`- ${row.id} and ${next.id} (${row.item.number}, ${next.item.number}) share one step number. If they are alternatives, branch from the step before to each and rejoin at the step after with labels. If they run in sequence, connect ${row.id} --> ${next.id}.`];
  });
}

function decisions(rows: Row[]): string[] {
  return rows.filter((row) => row.list.decision).map((row) => {
    const lines = row.list.items.map((item) => String(item.line)).join(", ");
    return `- ${row.id} is the choice "${row.list.heading}" (questions on lines ${lines}). Draw one labelled arrow from it to the first step of each lane its questions name.`;
  });
}

/** 3a and 3b share step 3: alternatives or sub-steps, so the model decides from the text. */
function siblings(row: Row, next: Row): boolean {
  const a = /^(\d+)[a-z]$/i.exec(row.item.number);
  const b = /^(\d+)[a-z]$/i.exec(next.item.number);
  return a?.[1] !== undefined && a[1] === b?.[1] && row.list === next.list;
}

/** A choice list becomes one decision node; every other item becomes its own node. */
function assignIds(lists: NumberedList[]): Row[] {
  const entries = lists.flatMap((list) => list.decision
    ? [{ list, item: { number: "", title: list.heading, line: list.line } }]
    : list.items.map((item) => ({ list, item })));
  return entries.map((entry, index) => ({ id: `S${String(index + 1)}`, ...entry }));
}

function rangeOf(rows: Row[], list: NumberedList): string {
  const ids = rows.filter((row) => row.list === list).map((row) => row.id);
  return ids.length > 1 ? `${ids[0] ?? ""} to ${ids.at(-1) ?? ""}` : (ids[0] ?? "");
}

/** Two rows in a row of the same list, not alternatives. */
function chains(row: Row, next: Row): boolean {
  return next.list === row.list && !siblings(row, next);
}

function formatNode(row: Row): string {
  const safe = row.item.title.replace(/"/g, "'");
  return row.list.decision ? `  ${row.id}{"${safe}"}` : `  ${row.id}["${safe}"]`;
}

function skeleton(args: WorkflowArgs, rows: Row[]): string[] {
  const shown = rows.slice(0, MAX_ROWS);
  const arrows = shown.flatMap((row, index) => {
    const next = shown.at(index + 1);
    return next && chains(row, next) ? [`  ${row.id} --> ${next.id}`] : [];
  });
  const rest = rows.slice(MAX_ROWS);
  return [
    `Mermaid skeleton for ${args.target.file}:`,
    ...(rest.length > 0 ? [`(Shows the first ${String(MAX_ROWS)} of ${String(rows.length)} steps. Add ${rest[0]?.id ?? ""} to ${rest.at(-1)?.id ?? ""} the same way, from line ${String(rest[0]?.item.line ?? 0)} on.)`] : []),
    "",
    "```mermaid",
    "flowchart TD",
    ...shown.map(formatNode),
    ...arrows,
    "```",
  ];
}

function scriptHint(skillRoot: string): string {
  const scripts = [...listFiles(skillRoot, ""), ...listFiles(skillRoot, "scripts")].filter((file) => SCRIPT_FILE.test(file)).slice(0, MAX_SCRIPTS);
  return scripts.length > 0 ? ` (this skill has: ${scripts.join(", ")})` : "";
}

function listFiles(root: string, folder: string): string[] {
  try {
    return fs.readdirSync(path.join(root, folder), { withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => (folder ? `${folder}/${entry.name}` : entry.name));
  } catch {
    return [];
  }
}
