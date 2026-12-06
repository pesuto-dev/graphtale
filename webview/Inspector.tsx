import Markdown from "react-markdown";
import type { ReactElement } from "react";
import type { FileContentPayload, SkillEdge, SkillNode } from "@shared/protocol";
import { kindLabel } from "@shared/kind";
import { inspectorCaption, inspectorLinks, inspectorPlace, inspectorRole, sourceLines, type InspectorLink } from "./inspectorModel";
import { ShapeMark } from "./ShapeMark";
import { vscode } from "./vscode";

export function Inspector({
  open,
  onToggle,
  node,
  content,
  edges,
  nodes,
  onSelectNode,
}: {
  open: boolean;
  onToggle: () => void;
  node: SkillNode | undefined;
  content: FileContentPayload | undefined;
  edges: SkillEdge[];
  nodes: SkillNode[];
  onSelectNode: (id: string) => void;
}): ReactElement {
  if (!open) {
    return (
      <section className="inspector collapsed">
        <button type="button" className="inspector-hide" onClick={onToggle} aria-expanded={false}>Show inspector</button>
        <span className="hint">Select a step to inspect its source.</span>
      </section>
    );
  }
  if (!node) {
    return (
      <section className="inspector">
        <header className="inspector-head">
          <h2>Inspector</h2>
          <button type="button" className="inspector-hide" onClick={onToggle} aria-expanded={true}>Hide inspector</button>
        </header>
        <p className="hint">Select a node to read the file it belongs to.</p>
      </section>
    );
  }
  return <InspectorBody node={node} content={content} edges={edges} nodes={nodes} onToggle={onToggle} onSelectNode={onSelectNode} />;
}

function InspectorBody({
  node,
  content,
  edges,
  nodes,
  onToggle,
  onSelectNode,
}: {
  node: SkillNode;
  content: FileContentPayload | undefined;
  edges: SkillEdge[];
  nodes: SkillNode[];
  onToggle: () => void;
  onSelectNode: (id: string) => void;
}): ReactElement {
  const text = content?.nodeId === node.id ? content.text : "";
  const wrapper = content?.nodeId === node.id ? content.wrapper : undefined;
  const place = [inspectorPlace(node.path), sourceLines(node.source)].filter((part) => part.length > 0).join(" · ");
  const role = inspectorRole(node);
  return (
    <section className="inspector">
      <header className="inspector-head">
        <div className="inspector-title">
          <h2>{node.label}</h2>
          <div className="inspector-identity">
            <ShapeMark kind={node.kind} />
            <span>{kindLabel(node.kind)}</span>
            {node.isEntry ? <span className="status-pill on">entry</span> : null}
            {role ? <span className="status-pill">{role}</span> : null}
          </div>
        </div>
        <button type="button" className="inspector-hide" onClick={onToggle} aria-expanded={true}>Hide inspector</button>
      </header>
      <div className="inspector-location">
        <p className="path" title={node.path}>{place}</p>
        <div className="inspector-location-actions">
          {node.resourcePath ? (
            <button type="button" className="inspector-link" onClick={() => vscode.postMessage({ type: "openFile", nodeId: node.id, target: "resource" })}>
              Open referenced resource
            </button>
          ) : null}
          <button type="button" className="inspector-link" onClick={() => vscode.postMessage({ type: "openFile", nodeId: node.id })}>
            {node.source ? "Open instruction" : "Open file"}
          </button>
        </div>
      </div>
      <p className="inspector-caption">{inspectorCaption(node)}</p>
      {content?.nodeId === node.id && content.notice ? <p role="status" className="callout">{content.notice}</p> : null}
      {node.summary ? <p className="summary">{node.summary}</p> : null}
      <LinkRow title="From" links={inspectorLinks(edges, nodes, node.id, "in")} onSelectNode={onSelectNode} />
      <LinkRow title="Next" links={inspectorLinks(edges, nodes, node.id, "out")} onSelectNode={onSelectNode} />
      <Uses node={node} onSelectNode={onSelectNode} />
      <Source node={node} text={text} wrapper={wrapper} />
    </section>
  );
}

function LinkRow({
  title,
  links,
  onSelectNode,
}: {
  title: string;
  links: InspectorLink[];
  onSelectNode: (id: string) => void;
}): ReactElement | null {
  if (links.length === 0) {
    return null;
  }
  return (
    <div className="inspector-links">
      <p className="hint">{title}</p>
      <div className="uses">
        {links.map((link) => (
          <button key={link.id} type="button" className="chip chip-link" onClick={() => onSelectNode(link.id)}>
            {link.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Uses({ node, onSelectNode }: { node: SkillNode; onSelectNode: (id: string) => void }): ReactElement | null {
  if (node.uses.length === 0) {
    return null;
  }
  return (
    <div className="uses">
      {node.uses.map((chip) => (
        <button
          key={chip.label}
          type="button"
          className={`chip ${chip.targetId ? "chip-link" : ""}`}
          disabled={!chip.targetId}
          onClick={() => {
            if (chip.targetId) {
              onSelectNode(chip.targetId);
            }
          }}
        >
          {chip.label}
        </button>
      ))}
    </div>
  );
}

function Source({
  node,
  text,
  wrapper,
}: {
  node: SkillNode;
  text: string;
  wrapper: FileContentPayload["wrapper"];
}): ReactElement {
  const openWrapper = () => vscode.postMessage({ type: "openFile", nodeId: node.id, target: "wrapper" });
  if (!wrapper) {
    return <div className="md"><Markdown>{text}</Markdown></div>;
  }
  return (
    <div className="block-view">
      <pre className="dim" onDoubleClick={openWrapper}>{wrapper.prefix}</pre>
      <div className="md"><Markdown>{text}</Markdown></div>
      <pre className="dim" onDoubleClick={openWrapper}>{wrapper.suffix}</pre>
    </div>
  );
}
