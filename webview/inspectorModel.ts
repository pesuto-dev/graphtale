import type { NodeKind, SkillEdge, SkillNode, SourceRange } from "@shared/protocol";

export interface InspectorLink {
  id: string;
  label: string;
  kind: NodeKind;
  branch?: string;
  inferred: boolean;
}

const MARKDOWN_EXT = /\.(?:md|mdx|markdown)$/i;

/** Last two path segments, so the inspector does not repeat the home directory. */
export function inspectorPlace(path: string): string {
  const parts = path.split(/[/\\]/).filter((part) => part.length > 0);
  if (parts.length <= 2) {
    return parts.join("/") || path;
  }
  return parts.slice(-2).join("/");
}

export function resourceBasename(path: string | undefined): string | undefined {
  if (!path) {
    return undefined;
  }
  const parts = path.split(/[/\\]/).filter((part) => part.length > 0);
  return parts.at(-1);
}

export function sourceLines(source: SourceRange | undefined): string {
  if (!source) {
    return "";
  }
  if (source.startLine === source.endLine) {
    return `line ${String(source.startLine)}`;
  }
  return `lines ${String(source.startLine)}–${String(source.endLine)}`;
}

export function sourceRangeTag(source: SourceRange | undefined): string | undefined {
  if (!source) {
    return undefined;
  }
  if (source.startLine === source.endLine) {
    return `L${String(source.startLine)}`;
  }
  return `L${String(source.startLine)}–${String(source.endLine)}`;
}

export function sourceHeading(node: SkillNode): string {
  if (node.kind === "gate") {
    return "Branch rule";
  }
  if (node.source) {
    return "Source instruction";
  }
  return "File preview";
}

/** Only roles not already named by the kind label. */
export function inspectorRole(node: SkillNode): string | undefined {
  if (node.kind === "gate") {
    return "branch";
  }
  if (node.isBlock) {
    return "block";
  }
  return undefined;
}

/** Hide the node summary when the source body already starts with the same text. */
export function distinctSummary(summary: string, text: string): string | undefined {
  const trimmed = summary.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  const normalizedSummary = normalizeForCompare(trimmed);
  const normalizedText = normalizeForCompare(text);
  if (normalizedText.length > 0 && normalizedText.startsWith(normalizedSummary)) {
    return undefined;
  }
  return trimmed;
}

/** Render non-markdown full files as code so `#` comments do not become headings. */
export function isPlainCodeFile(node: SkillNode): boolean {
  if (node.source && MARKDOWN_EXT.test(node.source.path)) {
    return false;
  }
  return !MARKDOWN_EXT.test(node.path);
}

export function inspectorLinks(
  edges: SkillEdge[],
  nodes: SkillNode[],
  nodeId: string,
  direction: "in" | "out",
): InspectorLink[] {
  const seen = new Set<string>();
  const result: InspectorLink[] = [];
  for (const edge of edges) {
    const link = linkFor(edge, nodes, nodeId, direction);
    if (!link) {
      continue;
    }
    const key = `${link.id}\0${link.branch ?? ""}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push(link);
    }
  }
  return result;
}

function linkFor(
  edge: SkillEdge,
  nodes: SkillNode[],
  nodeId: string,
  direction: "in" | "out",
): InspectorLink | undefined {
  const startId = direction === "out" ? edge.from : edge.to;
  const endId = direction === "out" ? edge.to : edge.from;
  if (startId !== nodeId) {
    return undefined;
  }
  const target = nodes.find((item) => item.id === endId);
  if (!target) {
    return undefined;
  }
  const inferred = edge.relationship === "inferred" || edge.confidence === "low" || edge.inferred === true;
  return {
    id: target.id,
    label: target.label,
    kind: target.kind,
    branch: edge.label?.trim() ? edge.label.trim() : undefined,
    inferred,
  };
}

function normalizeForCompare(value: string): string {
  return value.replaceAll(/\s+/g, " ").trim().toLowerCase();
}
