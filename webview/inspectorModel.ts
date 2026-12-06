import type { SkillEdge, SkillNode, SourceRange } from "@shared/protocol";

export interface InspectorLink {
  id: string;
  label: string;
}

/** Last two path segments, so the inspector does not repeat the home directory. */
export function inspectorPlace(path: string): string {
  const parts = path.split(/[/\\]/).filter((part) => part.length > 0);
  if (parts.length <= 2) {
    return parts.join("/") || path;
  }
  return parts.slice(-2).join("/");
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

export function inspectorCaption(node: SkillNode): string {
  if (node.kind === "gate") {
    return "Branches in this step are stated in the source.";
  }
  if (node.source) {
    return "Instruction text from the source, not an execution trace.";
  }
  return "This file is in the skill inventory, not a step in the flow.";
}

/** Only the roles that are not already the kind name. "file" looked like a button. */
export function inspectorRole(node: SkillNode): string | undefined {
  if (node.kind === "gate") {
    return "branch";
  }
  if (node.isBlock) {
    return "block";
  }
  return undefined;
}

export function inspectorLinks(edges: SkillEdge[], nodes: SkillNode[], nodeId: string, direction: "in" | "out"): InspectorLink[] {
  return edges.flatMap((edge) => linkFor(edge, nodes, nodeId, direction));
}

function linkFor(edge: SkillEdge, nodes: SkillNode[], nodeId: string, direction: "in" | "out"): InspectorLink[] {
  const endId = direction === "out" ? edge.to : edge.from;
  const startId = direction === "out" ? edge.from : edge.to;
  if (startId !== nodeId) {
    return [];
  }
  const target = nodes.find((item) => item.id === endId);
  if (!target) {
    return [];
  }
  return [{ id: target.id, label: linkLabel(edge, target, direction) }];
}

function linkLabel(edge: SkillEdge, target: SkillNode, direction: "in" | "out"): string {
  const relation = edge.relationship ? ` (${edge.relationship})` : "";
  if (direction === "out" && edge.label) {
    return `${edge.label} → ${target.label}${relation}`;
  }
  return `${target.label}${relation}`;
}
