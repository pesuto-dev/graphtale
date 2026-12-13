interface ArrowCursor {
  index: number;
  depth: number;
  inQuotes: boolean;
  match?: RegExpMatchArray;
}

// Anchored so the search never skips into a quoted or bracketed label.
// `-->`, `--->`, `==>`, `->`, `-.->`, `-..->`, `-- label -->`, `-. label .->`,
// `-->|label|`, `-->|"label with | pipes"|`, `-->|'same'|`
const ARROW_PATTERN =
  /^(?:--\s+([^-\n]+?)\s+-->|-\.\s+([^.\n]+?)\s+\.->|==\s+([^=\n]+?)\s+==>|(-\.+->|-{2,}>|==+>|->)(?:\s*\|(?:"([^"]*)"|'([^']*)'|([^|\n]+))\|)?)/;

/** Mermaid arrows that sit outside quoted strings and bracketed node labels. */
export function findMermaidArrows(statement: string): RegExpMatchArray[] {
  const matches: RegExpMatchArray[] = [];
  let cursor: ArrowCursor = { index: 0, depth: 0, inQuotes: false };
  while (cursor.index < statement.length) {
    cursor = stepArrow(statement, cursor);
    if (cursor.match) matches.push(cursor.match);
  }
  return matches;
}

function stepArrow(statement: string, cursor: ArrowCursor): ArrowCursor {
  const ch = statement.at(cursor.index) ?? "";
  const base = { index: cursor.index + 1, depth: cursor.depth, inQuotes: cursor.inQuotes };
  if (ch === "\"") return { ...base, inQuotes: !cursor.inQuotes };
  if (cursor.inQuotes) return base;
  const depth = nextDepth(cursor.depth, ch);
  if (depth !== cursor.depth) return { ...base, depth, inQuotes: false };
  if (cursor.depth === 0 && isArrowStart(ch)) {
    const match = matchArrowAt(statement, cursor.index);
    if (match) return { index: cursor.index + match[0].length, depth: 0, inQuotes: false, match };
  }
  return { ...base, inQuotes: false };
}

function nextDepth(depth: number, ch: string): number {
  if (ch === "[" || ch === "(" || ch === "{") return depth + 1;
  if (ch === "]" || ch === ")" || ch === "}") return Math.max(0, depth - 1);
  return depth;
}

function isArrowStart(ch: string): boolean {
  return ch === "-" || ch === "=";
}

function matchArrowAt(statement: string, index: number): RegExpMatchArray | undefined {
  const match = ARROW_PATTERN.exec(statement.slice(index));
  if (!match) return undefined;
  match.index = index;
  return match;
}
