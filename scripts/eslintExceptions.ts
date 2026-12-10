import fs from "node:fs";
import path from "node:path";

const EXPORT_MARKER = "export const temporaryExceptions =";

export function currentExceptionPairs(repoRoot = process.cwd()): string[] {
  const source = fs.readFileSync(path.join(repoRoot, "eslint.exceptions.mjs"), "utf8");
  return pairsFromSource(source);
}

/** `file` + tab + rule, ordered by UTF-16 code unit so CI locales agree. */
export function pairsFromSource(source: string): string[] {
  const start = source.indexOf(EXPORT_MARKER);
  if (start < 0) {
    throw new Error("eslint.exceptions.mjs is missing temporaryExceptions. scripts/eslint-exceptions.test.ts reads that export.");
  }
  const pairs: string[] = [];
  const body = source.slice(start + EXPORT_MARKER.length);
  for (const block of body.matchAll(/"([^"\\]+)"\s*:\s*\[([\s\S]*?)\]/g)) {
    const file = block[1];
    const rulesBody = block[2];
    for (const ruleMatch of rulesBody.matchAll(/"([^"\\]+)"/g)) {
      pairs.push(`${file}\t${ruleMatch[1]}`);
    }
  }
  if (pairs.length === 0) {
    throw new Error("eslint.exceptions.mjs has no exception pairs. The freeze test could not read the list.");
  }
  return pairs.sort(compareCodeUnits);
}

export function grownPairs(actual: readonly string[], allowed: readonly string[]): string[] {
  const allow = new Set(allowed);
  return actual.filter((pair) => !allow.has(pair)).map(describeGrowth);
}

export function stalePairs(actual: readonly string[], allowed: readonly string[]): string[] {
  const current = new Set(actual);
  return allowed.filter((pair) => !current.has(pair)).map(describeStale);
}

function describeGrowth(pair: string): string {
  const { file, rule } = splitPair(pair);
  return `${file} suppresses ${rule}. Fix ${file} so ${rule} passes. Do not add it to eslint.exceptions.mjs.`;
}

function describeStale(pair: string): string {
  const { file, rule } = splitPair(pair);
  return `${file} no longer suppresses ${rule}. Remove that pair from scripts/eslint-exception-allowlist.ts.`;
}

function splitPair(pair: string): { file: string; rule: string } {
  const tab = pair.indexOf("\t");
  return { file: pair.slice(0, tab), rule: pair.slice(tab + 1) };
}

function compareCodeUnits(left: string, right: string): number {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}
