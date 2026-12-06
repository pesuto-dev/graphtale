import type { ReactElement, Ref } from "react";
import type { SkillNode } from "@shared/protocol";
import { kindLabel } from "@shared/kind";
import { CatalogSearch } from "./CatalogSearch";
import { inspectorPlace } from "./inspectorModel";
import { inventoryCounts, type InventoryGroup } from "./inventoryGroups";
import { ShapeMark } from "./ShapeMark";
import { useCatalogSearch } from "./useCatalogSearch";

export type { InventoryCounts, InventoryGroup, InventoryGroupId } from "./inventoryGroups";
export { groupInventory, inventoryCounts } from "./inventoryGroups";

interface StatItem {
  label: string;
  count: number;
}

function relativeSkillPath(filePath: string, rootPath: string | undefined): string {
  if (rootPath) {
    const normPath = filePath.replaceAll("\\", "/");
    const normRoot = rootPath.replaceAll("\\", "/").replace(/\/+$/, "");
    if (normPath.startsWith(`${normRoot}/`)) {
      return normPath.slice(normRoot.length + 1);
    }
  }
  return inspectorPlace(filePath);
}

function InventoryStats({ counts }: { counts: ReturnType<typeof inventoryCounts> }): ReactElement {
  const items: StatItem[] = [
    { label: counts.agents === 1 ? "agent" : "agents", count: counts.agents },
    { label: counts.scripts === 1 ? "script" : "scripts", count: counts.scripts },
    { label: counts.references === 1 ? "ref" : "refs", count: counts.references },
    { label: counts.handoffs === 1 ? "handoff" : "handoffs", count: counts.handoffs },
  ];
  return (
    <div className="inventory-stats">
      {items.map((item) => (
        <span key={item.label} className={item.count === 0 ? "inventory-stat is-zero" : "inventory-stat"}>
          <strong>{item.count}</strong>
          <span>{item.label}</span>
        </span>
      ))}
    </div>
  );
}

function InventoryRow({
  node,
  rootPath,
  selected,
  onSelect,
  onOpen,
}: {
  node: SkillNode;
  rootPath?: string;
  selected: boolean;
  onSelect: (id: string) => void;
  onOpen: (nodeId: string) => void;
}): ReactElement {
  return (
    <li>
      <button
        type="button"
        className={selected ? "inventory-row is-selected" : "inventory-row"}
        aria-current={selected ? "true" : undefined}
        onClick={() => {
          onSelect(node.id);
        }}
        onDoubleClick={() => {
          onOpen(node.id);
        }}
      >
        <span className="inventory-row-main">
          <ShapeMark kind={node.kind} />
          <span className="inventory-label">{node.label}</span>
          <span className="inventory-kind">{kindLabel(node.kind)}</span>
        </span>
        {node.summary ? <span className="inventory-summary">{node.summary}</span> : null}
        <span className="inventory-path" title={node.path}>
          {relativeSkillPath(node.path, rootPath)}
        </span>
      </button>
    </li>
  );
}

function InventoryEmpty(): ReactElement {
  return (
    <p className="inventory-empty">
      No skill files found in this folder. Open a directory that contains <code>SKILL.md</code>.
    </p>
  );
}

function InventoryGroupSection({
  group,
  rootPath,
  selectedId,
  onSelect,
  onOpen,
}: {
  group: InventoryGroup;
  rootPath?: string;
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  onOpen: (nodeId: string) => void;
}): ReactElement {
  return (
    <section className="inventory-group">
      <header className="inventory-group-head">
        <h3>{group.title}</h3>
        <span className="stat-pill">{group.nodes.length}</span>
      </header>
      <ul>
        {group.nodes.map((item) => (
          <InventoryRow
            key={item.id}
            node={item}
            rootPath={rootPath}
            selected={item.id === selectedId}
            onSelect={onSelect}
            onOpen={onOpen}
          />
        ))}
      </ul>
    </section>
  );
}

function InventoryHeader({ nodes }: { nodes: SkillNode[] }): ReactElement {
  return (
    <header className="inventory-head">
      <h2>Inventory</h2>
      <InventoryStats counts={inventoryCounts(nodes)} />
    </header>
  );
}

function NoMatch({ query }: { query: string }): ReactElement {
  return <p className="inventory-empty">No files match &ldquo;{query.trim()}&rdquo;.</p>;
}

interface InventoryBodyProps {
  total: number;
  query: string;
  rootPath?: string;
  groups: InventoryGroup[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  onOpen: (nodeId: string) => void;
}

function InventoryBody(props: InventoryBodyProps): ReactElement {
  let body: ReactElement;
  if (props.total === 0) {
    body = <InventoryEmpty />;
  } else if (props.groups.length === 0) {
    body = <NoMatch query={props.query} />;
  } else {
    body = (
      <>
        {props.groups.map((group) => (
          <InventoryGroupSection
            key={group.id}
            group={group}
            rootPath={props.rootPath}
            selectedId={props.selectedId}
            onSelect={props.onSelect}
            onOpen={props.onOpen}
          />
        ))}
      </>
    );
  }
  return <div className="inventory-body">{body}</div>;
}

export interface CatalogInventoryProps {
  nodes: SkillNode[];
  rootPath?: string;
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  onOpen: (nodeId: string) => void;
  searchRef?: Ref<HTMLInputElement>;
}

export function CatalogInventory({
  nodes,
  rootPath,
  selectedId,
  onSelect,
  onOpen,
  searchRef,
}: CatalogInventoryProps): ReactElement {
  const search = useCatalogSearch(nodes);
  return (
    <div className="inventory">
      <InventoryHeader nodes={nodes} />
      <CatalogSearch
        query={search.query}
        status={search.status}
        inputRef={searchRef}
        onQuery={search.onQuery}
        onKeyDown={search.onKeyDown}
      />
      <InventoryBody
        total={nodes.length}
        query={search.query}
        rootPath={rootPath}
        groups={search.groups}
        selectedId={selectedId}
        onSelect={onSelect}
        onOpen={onOpen}
      />
    </div>
  );
}
