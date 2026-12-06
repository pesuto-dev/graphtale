import type { DetectedLink, DetectedStep, Detection } from "./procedureDetection";
import { cycleFinding, reaches } from "./procedureFindings";
import { PATTERN_LINE_LIMIT, matchHeading, popParentsAtOrAbove } from "./procedureLines";
import { ENGLISH, type Vocabulary } from "./procedureVocabulary";
import { maskFrontmatter } from "./text";

interface BlockLine { lineNumber: number; text: string }

interface MermaidNode {
  id: string;
  label: string;
  explicitLabel: boolean;
  isGate: boolean;
  line: number;
  body: string;
}

interface ParsedToken {
  id: string;
  label?: string;
  isGate: boolean;
}

interface MermaidEdge {
  from: string;
  to: string;
  label?: string;
  inferred: boolean;
  line: number;
}

interface ParsedBlock {
  nodes: Map<string, MermaidNode>;
  edges: MermaidEdge[];
}

interface BuiltGraph {
  links: DetectedLink[];
  findings: string[];
  invalid: boolean;
}

const FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const FLOWCHART_HEADER = /^(?:flowchart|graph)(?:\s+(?:TD|TB|BT|RL|LR))?\s*;?\s*$/i;
const IGNORED_LINE = /^(?:%%|subgraph\b|end\b|direction\b|classDef\b|class\s|style\s|linkStyle\b|click\b|accTitle\b|accDescr\b)/i;
const NODE_ID = /^[A-Za-z_][A-Za-z0-9_-]*$/;

// Matches Mermaid arrows with optional inline or pipe labels:
// `-->`, `--->`, `==>`, `->`, `-.->`, `-..->`, `-- label -->`, `-. label .->`,
// `-->|label|`, `-->|"label with | pipes"|`, `-->|'same'|`
const ARROW_PATTERN =
  /(?:--\s+([^-\n]+?)\s+-->|-\.\s+([^.\n]+?)\s+\.->|==\s+([^=\n]+?)\s+==>|(-\.+->|-{2,}>|==+>|->)(?:\s*\|(?:"([^"]*)"|'([^']*)'|([^|\n]+))\|)?)/g;

/** Extract a Mermaid flowchart (`flowchart` / `graph`) outside skip sections. */
export function extractMermaid(
  text: string,
  sourcePath: string,
  vocabulary: Vocabulary = ENGLISH,
): Detection | undefined {
  const blocks = findFlowchartBlocks(text, vocabulary);
  for (const block of blocks) {
    const parsed = parseBlock(block);
    if (parsed.edges.length === 0 && parsed.nodes.size < 2) continue;
    return toDetection(parsed, sourcePath);
  }
  return undefined;
}

interface OpenFence { char: string; length: number; mermaid: boolean; lines: BlockLine[] }

function findFlowchartBlocks(text: string, vocabulary: Vocabulary): BlockLine[][] {
  const lines = maskFrontmatter(text);
  const parents: { level: number; excluded: boolean }[] = [];
  const blocks: BlockLine[][] = [];
  let fence: OpenFence | undefined;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines.at(index) ?? "";
    const delimiter = FENCE_OPEN.exec(line);
    if (fence) {
      fence = consumeFencedLine(fence, delimiter, { lineNumber: index + 1, text: line }, blocks);
      continue;
    }
    const heading = matchHeading(line);
    if (heading) {
      updateSectionExclusion(parents, heading.level, heading.title, vocabulary);
      continue;
    }
    fence = openMermaidFence(delimiter, parents);
  }
  return blocks;
}

function consumeFencedLine(
  fence: OpenFence,
  delimiter: RegExpExecArray | null,
  item: BlockLine,
  blocks: BlockLine[][],
): OpenFence | undefined {
  if (!isFenceClose(fence, delimiter)) {
    if (fence.mermaid) fence.lines.push(item);
    return fence;
  }
  if (fence.mermaid && isFlowchartBlock(fence.lines)) blocks.push(fence.lines);
  return undefined;
}

function openMermaidFence(
  delimiter: RegExpExecArray | null,
  parents: { level: number; excluded: boolean }[],
): OpenFence | undefined {
  const marker = delimiter?.at(1);
  if (!delimiter || !marker) return undefined;
  const info = delimiter.at(2)?.trim() ?? "";
  const excluded = parents.some((parent) => parent.excluded);
  const mermaid = !excluded && /^mermaid(?:\s|$)/i.test(info);
  return { char: marker[0], length: marker.length, mermaid, lines: [] };
}

function isFenceClose(
  fence: { char: string; length: number },
  delimiter: RegExpExecArray | null,
): boolean {
  const marker = delimiter?.[1];
  if (!delimiter || !marker) return false;
  return marker.startsWith(fence.char) && marker.length >= fence.length && delimiter[2].trim() === "";
}

function updateSectionExclusion(
  parents: { level: number; excluded: boolean }[],
  level: number,
  title: string,
  vocabulary: Vocabulary,
): void {
  popParentsAtOrAbove(parents, level);
  // Level-1 document titles never exclude the entire skill.
  const excluded = (level > 1 && vocabulary.isSkipSection(title)) || parents.some((parent) => parent.excluded);
  parents.push({ level, excluded });
}

function isFlowchartBlock(lines: BlockLine[]): boolean {
  const first = lines.find((item) => {
    const trimmed = item.text.trim();
    return trimmed.length > 0 && !trimmed.startsWith("%%");
  });
  return first !== undefined && FLOWCHART_HEADER.test(first.text.trim());
}

function parseBlock(lines: BlockLine[]): ParsedBlock {
  const nodes = new Map<string, MermaidNode>();
  const edges: MermaidEdge[] = [];
  let headerSeen = false;

  for (const item of lines) {
    if (item.text.length > PATTERN_LINE_LIMIT) continue;
    const stripped = stripComment(item.text).trim();
    if (!stripped) continue;
    if (!headerSeen) {
      if (FLOWCHART_HEADER.test(stripped)) headerSeen = true;
      continue;
    }
    for (const statement of splitStatements(stripped)) {
      parseStatement(statement, item.lineNumber, nodes, edges);
    }
  }
  return { nodes, edges };
}

function stripComment(line: string): string {
  const index = line.indexOf("%%");
  return index >= 0 ? line.slice(0, index) : line;
}

function splitStatements(line: string): string[] {
  const parts: string[] = [];
  let current = "";
  let inQuotes = false;
  for (const ch of line) {
    if (ch === "\"") inQuotes = !inQuotes;
    if (ch === ";" && !inQuotes) {
      if (current.trim()) parts.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function parseStatement(
  statement: string,
  lineNumber: number,
  nodes: Map<string, MermaidNode>,
  edges: MermaidEdge[],
): void {
  if (IGNORED_LINE.test(statement)) return;
  const arrows = [...statement.matchAll(ARROW_PATTERN)];
  if (arrows.length === 0) {
    for (const token of parseNodeGroup(statement)) {
      recordNode(nodes, token, lineNumber, statement);
    }
    return;
  }
  parseArrowChain({ statement, arrows, lineNumber, nodes, edges });
}

interface ArrowChainInput {
  statement: string;
  arrows: RegExpMatchArray[];
  lineNumber: number;
  nodes: Map<string, MermaidNode>;
  edges: MermaidEdge[];
}

function parseArrowChain(input: ArrowChainInput): void {
  const { statement, arrows, lineNumber, nodes, edges } = input;
  const segments: string[] = [];
  let cursor = 0;
  for (const match of arrows) {
    const start = match.index ?? 0;
    segments.push(statement.slice(cursor, start).trim());
    cursor = start + match[0].length;
  }
  segments.push(statement.slice(cursor).trim());

  const groups = segments.map((segment) => {
    const tokens = parseNodeGroup(segment);
    for (const token of tokens) recordNode(nodes, token, lineNumber, statement);
    return tokens;
  });

  for (let index = 0; index < arrows.length; index += 1) {
    const arrow = arrows[index];
    const fromGroup = groups[index] ?? [];
    const toGroup = groups[index + 1] ?? [];
    const info = arrowInfo(arrow);
    for (const from of fromGroup) {
      for (const to of toGroup) {
        edges.push({ from: from.id, to: to.id, label: info.label, inferred: info.inferred, line: lineNumber });
      }
    }
  }
}

function arrowInfo(match: RegExpMatchArray): { label?: string; inferred: boolean } {
  const groups: (string | undefined)[] = [
    match.at(1),
    match.at(2),
    match.at(3),
    match.at(5),
    match.at(6),
    match.at(7),
  ];
  const rawLabel = groups.find((value): value is string => value !== undefined && value.length > 0);
  const label = rawLabel ? cleanLabel(rawLabel) : undefined;
  const dashedInline = (match.at(2) ?? "").length > 0;
  const dashedArrow = (match.at(4) ?? "").includes(".");
  return { label: label && label.length > 0 ? label : undefined, inferred: dashedInline || dashedArrow };
}

function parseNodeGroup(segment: string): ParsedToken[] {
  const parts = splitOnAmpersand(segment);
  const tokens: ParsedToken[] = [];
  for (const part of parts) {
    const token = parseNodeToken(part);
    if (token) tokens.push(token);
  }
  return tokens;
}

function bracketDelta(ch: string): number {
  if (ch === "[" || ch === "(" || ch === "{") return 1;
  if (ch === "]" || ch === ")" || ch === "}") return -1;
  return 0;
}

function splitOnAmpersand(text: string): string[] {
  const parts: string[] = [];
  let current = "";
  let depth = 0;
  let inQuotes = false;
  for (const ch of text) {
    if (ch === "\"") inQuotes = !inQuotes;
    if (!inQuotes) depth = Math.max(0, depth + bracketDelta(ch));
    if (!inQuotes && depth === 0 && ch === "&") {
      if (current.trim()) parts.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function parseNodeToken(raw: string): ParsedToken | undefined {
  // Strip optional Mermaid `:::className` suffix.
  const text = raw.trim().replace(/:::[A-Za-z0-9_-]+$/, "").trim();
  if (!text) return undefined;
  if (NODE_ID.test(text)) return { id: text, isGate: false };
  const idMatch = /^([A-Za-z_][A-Za-z0-9_-]*)(.+)$/.exec(text);
  if (!idMatch?.[1] || !idMatch[2]) return undefined;
  const shape = extractShapeLabel(idMatch[2].trim());
  if (!shape) return undefined;
  return { id: idMatch[1], label: cleanLabel(shape.label), isGate: shape.isGate };
}

const SHAPE_PAIRS: { open: string; close: string; isGate: boolean }[] = [
  { open: "([", close: "])", isGate: false },
  { open: "((", close: "))", isGate: false },
  { open: "[[", close: "]]", isGate: false },
  { open: "[(", close: ")]", isGate: false },
  { open: "{{", close: "}}", isGate: true },
  { open: "{", close: "}", isGate: true },
  { open: "[", close: "]", isGate: false },
  { open: "(", close: ")", isGate: false },
];

function extractShapeLabel(rest: string): { label: string; isGate: boolean } | undefined {
  for (const pair of SHAPE_PAIRS) {
    if (rest.startsWith(pair.open) && rest.endsWith(pair.close) && rest.length > pair.open.length + pair.close.length) {
      return {
        label: rest.slice(pair.open.length, rest.length - pair.close.length),
        isGate: pair.isGate,
      };
    }
  }
  return undefined;
}

function cleanLabel(raw: string): string {
  const trimmed = raw.trim();
  const unquoted = trimmed.startsWith("\"") && trimmed.endsWith("\"") && trimmed.length >= 2
    ? trimmed.slice(1, -1)
    : trimmed;
  return unquoted.replace(/<br\s*\/?>/gi, " ").replace(/\s+/g, " ").trim();
}

function recordNode(
  nodes: Map<string, MermaidNode>,
  token: ParsedToken,
  lineNumber: number,
  body: string,
): void {
  const existing = nodes.get(token.id);
  if (!existing) {
    nodes.set(token.id, {
      id: token.id,
      label: token.label ?? token.id,
      explicitLabel: token.label !== undefined,
      isGate: token.isGate,
      line: lineNumber,
      body,
    });
    return;
  }
  if (!existing.explicitLabel && token.label !== undefined) {
    existing.label = token.label;
    existing.explicitLabel = true;
    existing.line = lineNumber;
    existing.body = body;
  }
  if (token.isGate) existing.isGate = true;
}

function toDetection(parsed: ParsedBlock, sourcePath: string): Detection {
  const ordered = [...parsed.nodes.values()];
  const indexById = new Map(ordered.map((node, index) => [node.id, index]));
  const steps: DetectedStep[] = ordered.map((node) => ({
    display: node.id,
    title: node.label,
    body: node.body,
    resource: node.label,
    source: { path: sourcePath, startLine: node.line, endLine: node.line },
    ...(node.isGate ? { isGate: true } : {}),
  }));
  const graph: BuiltGraph = { links: [], findings: [], invalid: false };
  for (const edge of parsed.edges) {
    addMermaidEdge({ graph, steps, indexById, edge, sourcePath });
  }
  const covered = coveredCount(graph.links);
  const allConnected = steps.length <= 1 || covered === steps.length;
  return {
    steps,
    links: graph.links,
    sourceKind: "Mermaid flowchart",
    findings: [...new Set(graph.findings)],
    relationships: !graph.invalid && allConnected ? "explicit" : "unresolved",
  };
}

interface AddEdgeInput {
  graph: BuiltGraph;
  steps: DetectedStep[];
  indexById: Map<string, number>;
  edge: MermaidEdge;
  sourcePath: string;
}

function addMermaidEdge(input: AddEdgeInput): void {
  const { graph, steps, indexById, edge, sourcePath } = input;
  const from = indexById.get(edge.from);
  const to = indexById.get(edge.to);
  if (from === undefined || to === undefined) return;
  if (from === to) {
    graph.invalid = true;
    graph.findings.push(`Self-loop ${edge.from} on line ${String(edge.line)}.`);
    return;
  }
  if (reaches(graph.links, to, from)) {
    graph.invalid = true;
    graph.findings.push(cycleFinding(steps, graph.links, from, to));
    return;
  }
  if (graph.links.some((link) => link.from === from && link.to === to && link.label === edge.label)) return;
  graph.links.push({
    from,
    to,
    label: edge.label,
    inferred: edge.inferred,
    source: { path: sourcePath, startLine: edge.line, endLine: edge.line },
  });
}

function coveredCount(links: DetectedLink[]): number {
  const visited = new Set<number>();
  const walk = (index: number): void => {
    if (visited.has(index)) return;
    visited.add(index);
    for (const edge of links) {
      if (edge.from === index) walk(edge.to);
      if (edge.to === index) walk(edge.from);
    }
  };
  const first = links.at(0);
  if (first) walk(first.from);
  return visited.size;
}
