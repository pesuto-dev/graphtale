import fs from "node:fs";
import path from "node:path";

/**
 * User-facing prose and UI text.
 * fixtures/, src/, and scripts/ stay out of this list: the skill corpus and the
 * parser match U+2014 on purpose, and capture tests copy macOS window titles.
 */
const PROSE_ROOTS = [
  "README.md",
  "AGENTS.md",
  "CONTRIBUTING.md",
  "package.json",
  "docs",
  "assets",
  "webview",
] as const;

const EM_DASH = "\u2014";

export interface ProseFile {
  path: string;
  text: string;
}

export interface EmDashHit {
  path: string;
  line: number;
  text: string;
}

export function proseFiles(repoRoot: string): ProseFile[] {
  const files: ProseFile[] = [];
  for (const root of PROSE_ROOTS) collectProse(repoRoot, root, files);
  files.sort((left, right) => left.path.localeCompare(right.path));
  return files;
}

export function emDashHits(files: readonly ProseFile[]): EmDashHit[] {
  const hits: EmDashHit[] = [];
  for (const file of files) {
    const lines = file.text.split(/\r?\n/);
    for (const [index, text] of lines.entries()) {
      if (!text.includes(EM_DASH)) continue;
      hits.push({ path: file.path, line: index + 1, text: text.trim() });
    }
  }
  return hits;
}

export function emDashFailure(hits: readonly EmDashHit[]): string {
  const listed = hits.map((hit) => `${hit.path}:${String(hit.line)} ${hit.text}`).join("\n");
  return [
    "Replace each em dash (U+2014) with a hyphen.",
    "This check covers README, AGENTS.md, CONTRIBUTING.md, package.json, docs, asset notes, and webview UI source.",
    "Leave fixtures, parser patterns, and macOS window titles verbatim.",
    listed,
  ].join("\n");
}

function collectProse(repoRoot: string, rel: string, out: ProseFile[]): void {
  const full = path.join(repoRoot, ...rel.split("/"));
  if (fs.statSync(full).isDirectory()) {
    for (const name of fs.readdirSync(full)) {
      if (name === "node_modules" || name === "dist") continue;
      collectProse(repoRoot, `${rel}/${name}`, out);
    }
    return;
  }
  if (!isGuarded(rel)) return;
  out.push({ path: rel, text: fs.readFileSync(full, "utf8") });
}

function isGuarded(rel: string): boolean {
  if (rel === "package.json" || rel.endsWith(".md")) return true;
  if (!rel.startsWith("webview/")) return false;
  return rel.endsWith(".ts") || rel.endsWith(".tsx") || rel.endsWith(".html");
}
