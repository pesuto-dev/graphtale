import type { ReactElement } from "react";
import Markdown from "react-markdown";
import type { FileContentPayload, SkillNode, UseChip } from "@shared/protocol";
import { kindClass } from "@shared/kind";
import {
  isPlainCodeFile,
  sourceHeading,
  sourceRangeTag,
  type InspectorLink,
} from "./inspectorModel";

export interface SourceCardProps {
  node: SkillNode;
  loaded: boolean;
  text: string;
  wrapper: FileContentPayload["wrapper"];
  onOpenWrapper: () => void;
}

export interface ConnectionsSectionProps {
  incoming: InspectorLink[];
  outgoing: InspectorLink[];
  uses: UseChip[];
  onSelectNode: (id: string) => void;
}

function SourceContent({
  node,
  loaded,
  text,
  wrapper,
  onOpenWrapper,
}: SourceCardProps): ReactElement {
  if (!loaded) {
    return <p className="inspector-source-state">Loading source…</p>;
  }
  if (text.trim().length === 0) {
    return <p className="inspector-source-state">No source text available.</p>;
  }
  const body = isPlainCodeFile(node) ? (
    <pre className="inspector-code">
      <code>{text}</code>
    </pre>
  ) : (
    <div className="inspector-md">
      <Markdown>{text}</Markdown>
    </div>
  );
  if (!wrapper) {
    return body;
  }
  return (
    <div className="inspector-block-view">
      <div className="inspector-wrapper-bar">
        <span>Surrounding context</span>
        <button type="button" className="inspector-inline-btn" onClick={onOpenWrapper}>
          Open wrapper
        </button>
      </div>
      <pre className="dim" onDoubleClick={onOpenWrapper} title="Double-click to open surrounding file">
        {wrapper.prefix}
      </pre>
      {body}
      <pre className="dim" onDoubleClick={onOpenWrapper} title="Double-click to open surrounding file">
        {wrapper.suffix}
      </pre>
    </div>
  );
}

export function SourceCard(props: SourceCardProps): ReactElement {
  const lineTag = sourceRangeTag(props.node.source);
  return (
    <div className="inspector-source">
      <div className="inspector-source-bar">
        <span className="inspector-section-label">{sourceHeading(props.node)}</span>
        {lineTag ? <span className="inspector-line-tag">{lineTag}</span> : null}
      </div>
      <div className="inspector-source-content">
        <SourceContent {...props} />
      </div>
    </div>
  );
}

function LinkGroup({
  title,
  arrow,
  links,
  onSelectNode,
}: {
  title: string;
  arrow: "←" | "→";
  links: InspectorLink[];
  onSelectNode: (id: string) => void;
}): ReactElement | null {
  if (links.length === 0) {
    return null;
  }
  return (
    <div className="inspector-rel-group">
      <span className="inspector-section-label">{title}</span>
      <div className="inspector-nav-list">
        {links.map((link) => (
          <button
            key={`${link.id}\0${link.branch ?? ""}`}
            type="button"
            className={`inspector-nav-btn ${link.inferred ? "is-inferred" : ""}`}
            title={link.inferred ? `${link.label} (inferred connection)` : link.label}
            onClick={() => {
              onSelectNode(link.id);
            }}
          >
            <span className="inspector-nav-arrow" aria-hidden="true">{arrow}</span>
            <span className={`inspector-kind-dot ${kindClass(link.kind)}`} aria-hidden="true" />
            {link.branch ? <span className="inspector-branch-tag">{link.branch}</span> : null}
            <span className="inspector-nav-label">{link.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function UsesGroup({
  uses,
  onSelectNode,
}: {
  uses: UseChip[];
  onSelectNode: (id: string) => void;
}): ReactElement | null {
  if (uses.length === 0) {
    return null;
  }
  return (
    <div className="inspector-rel-group">
      <span className="inspector-section-label">Uses</span>
      <div className="inspector-uses-list">
        {uses.map((chip) => {
          const targetId = chip.targetId;
          if (targetId) {
            return (
              <button
                key={chip.label}
                type="button"
                className="inspector-use-btn"
                onClick={() => {
                  onSelectNode(targetId);
                }}
              >
                <span>{chip.label}</span>
                <span className="inspector-use-arrow" aria-hidden="true">↗</span>
              </button>
            );
          }
          return (
            <span key={chip.label} className="inspector-use-tag">
              {chip.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export function ConnectionsSection({
  incoming,
  outgoing,
  uses,
  onSelectNode,
}: ConnectionsSectionProps): ReactElement | null {
  if (incoming.length === 0 && outgoing.length === 0 && uses.length === 0) {
    return null;
  }
  return (
    <div className="inspector-relations">
      <LinkGroup title="From" arrow="←" links={incoming} onSelectNode={onSelectNode} />
      <LinkGroup title="Next" arrow="→" links={outgoing} onSelectNode={onSelectNode} />
      <UsesGroup uses={uses} onSelectNode={onSelectNode} />
    </div>
  );
}
