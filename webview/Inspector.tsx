import type { CSSProperties, KeyboardEvent, ReactElement } from "react";
import type { FileContentPayload, SkillEdge, SkillNode } from "@shared/protocol";
import { kindClass, kindLabel } from "@shared/kind";
import {
  distinctSummary,
  inspectorLinks,
  inspectorPlace,
  inspectorRole,
  resourceBasename,
  sourceLines,
} from "./inspectorModel";
import { ConnectionsSection, SourceCard } from "./InspectorSections";
import { ShapeMark } from "./ShapeMark";
import type { InspectorDock } from "./useInspectorResize";
import { vscode } from "./vscode";

export interface InspectorProps {
  open: boolean;
  dock: InspectorDock;
  panelStyle: CSSProperties;
  onToggle: () => void;
  node: SkillNode | undefined;
  content: FileContentPayload | undefined;
  edges: SkillEdge[];
  nodes: SkillNode[];
  onSelectNode: (id: string) => void;
}

function CloseIcon(): ReactElement {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M4.5 4.5l7 7M11.5 4.5l-7 7"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function OpenIcon(): ReactElement {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M6.5 3.5h6v6M12.5 3.5L6.5 9.5M10.5 10.5v2h-7v-7h2"
        stroke="currentColor"
        strokeWidth="1.5"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CloseButton({ onToggle }: { onToggle: () => void }): ReactElement {
  return (
    <button
      type="button"
      className="inspector-close"
      onClick={onToggle}
      aria-label="Hide inspector"
      aria-expanded={true}
      title="Hide inspector (Esc)"
    >
      <CloseIcon />
    </button>
  );
}

function EmptyInspector({
  dock,
  panelStyle,
  onToggle,
  onKeyDown,
}: {
  dock: InspectorDock;
  panelStyle: CSSProperties;
  onToggle: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
}): ReactElement {
  return (
    <aside
      className={`inspector inspector-dock-${dock}`}
      aria-label="Step inspector"
      style={panelStyle}
      onKeyDown={onKeyDown}
    >
      <header className="inspector-head">
        <div className="inspector-head-row">
          <h2>Inspector</h2>
          <CloseButton onToggle={onToggle} />
        </div>
      </header>
      <div className="inspector-empty">
        <p className="inspector-empty-title">No step selected</p>
        <p className="inspector-empty-copy">
          Select a step in Flow or a file in Catalog to read its instructions and jump to the source line.
        </p>
      </div>
    </aside>
  );
}

function InspectorHeader({
  node,
  onToggle,
}: {
  node: SkillNode;
  onToggle: () => void;
}): ReactElement {
  const place = [inspectorPlace(node.path), sourceLines(node.source)]
    .filter((part) => part.length > 0)
    .join(" · ");
  const role = inspectorRole(node);
  const resourceName = resourceBasename(node.resourcePath);
  const openInstruction = (): void => {
    vscode.postMessage({ type: "openFile", nodeId: node.id });
  };
  const openResource = (): void => {
    vscode.postMessage({ type: "openFile", nodeId: node.id, target: "resource" });
  };
  return (
    <header className="inspector-head">
      <div className="inspector-head-row">
        <div className="inspector-title">
          <ShapeMark kind={node.kind} />
          <h2>{node.label}</h2>
        </div>
        <CloseButton onToggle={onToggle} />
      </div>
      <div className="inspector-meta">
        <span className={`inspector-kind ${kindClass(node.kind)}`}>{kindLabel(node.kind)}</span>
        {node.isEntry ? <span className="status-pill on">start</span> : null}
        {role ? <span className="status-pill">{role}</span> : null}
        <span className="inspector-path" title={node.path}>{place}</span>
      </div>
      <div className="inspector-actions">
        <button type="button" className="inspector-primary-btn" onClick={openInstruction}>
          <OpenIcon />
          <span>{node.source ? "Open instruction" : "Open file"}</span>
        </button>
        {node.resourcePath ? (
          <button
            type="button"
            className="inspector-secondary-btn"
            title={resourceName ? `Open ${resourceName} (${node.resourcePath})` : node.resourcePath}
            onClick={openResource}
          >
            <OpenIcon />
            <span>Open referenced resource</span>
          </button>
        ) : null}
      </div>
    </header>
  );
}

export function Inspector(props: InspectorProps): ReactElement | null {
  if (!props.open) {
    return null;
  }
  const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (event.key === "Escape") {
      event.stopPropagation();
      props.onToggle();
    }
  };
  if (!props.node) {
    return (
      <EmptyInspector
        dock={props.dock}
        panelStyle={props.panelStyle}
        onToggle={props.onToggle}
        onKeyDown={onKeyDown}
      />
    );
  }
  const { node, content, edges, nodes, onSelectNode } = props;
  const loaded = content?.nodeId === node.id;
  const text = loaded ? content.text : "";
  const wrapper = loaded ? content.wrapper : undefined;
  const notice = loaded ? content.notice : undefined;
  const summary = distinctSummary(node.summary, text);
  const incoming = inspectorLinks(edges, nodes, node.id, "in");
  const outgoing = inspectorLinks(edges, nodes, node.id, "out");
  const openWrapper = (): void => {
    vscode.postMessage({ type: "openFile", nodeId: node.id, target: "wrapper" });
  };
  return (
    <aside
      className={`inspector inspector-dock-${props.dock}`}
      aria-label="Step inspector"
      style={props.panelStyle}
      onKeyDown={onKeyDown}
    >
      <InspectorHeader node={node} onToggle={props.onToggle} />
      <div className="inspector-body">
        {notice ? <p role="status" className="callout">{notice}</p> : null}
        {summary ? <p className="inspector-summary">{summary}</p> : null}
        <SourceCard
          node={node}
          loaded={loaded}
          text={text}
          wrapper={wrapper}
          onOpenWrapper={openWrapper}
        />
        <ConnectionsSection
          incoming={incoming}
          outgoing={outgoing}
          uses={node.uses}
          onSelectNode={onSelectNode}
        />
      </div>
    </aside>
  );
}
