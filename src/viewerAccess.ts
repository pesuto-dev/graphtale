import * as path from "node:path";
import { inReadScope, type ReadScope } from "./readScope";
import type { SkillGraph, SourceRange, WebviewToHost } from "./shared/protocol";

/** Resolve only host-owned node data. A resource opens only inside the read scope. */
export function resolveOpenTarget(
  graphs: Array<SkillGraph | undefined>,
  request: Extract<WebviewToHost, { type: "openFile" }>,
  scope: ReadScope,
): SourceRange | undefined {
  const node = graphs.flatMap(graph => graph?.nodes ?? []).find(item => item.id === request.nodeId);
  if (!node) return undefined;
  if (request.target === "resource") return openResource(node.resourcePath, scope);
  if (request.target === "wrapper") {
    const graph = graphs.find(graph => graph?.nodes.includes(node));
    return graph?.rootPath ? { path: path.join(graph.rootPath, "SKILL.md"), startLine: 1, endLine: 1 } : undefined;
  }
  return node.source ?? { path: node.path, startLine: 1, endLine: 1 };
}

function openResource(resourcePath: string | undefined, scope: ReadScope): SourceRange | undefined {
  if (!resourcePath || !inReadScope(resourcePath, scope)) return undefined;
  return { path: resourcePath, startLine: 1, endLine: 1 };
}
