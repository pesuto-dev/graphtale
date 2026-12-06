import type { ReactElement, Ref } from "react";
import type { GraphView, LayoutDirection, SkillNode } from "@shared/protocol";
import type { AppViewModel } from "./appModel";
import { GoToStep } from "./GoToStep";
import { nodesPresentOnFlow } from "./stepMatch";
import type { ViewState } from "./useViewState";
import { ViewTabs } from "./ViewTabs";

export interface AppToolbarProps {
  skillName: string;
  view: GraphView;
  stale: boolean;
  compact: boolean;
  direction: LayoutDirection;
  inspectorOpen: boolean;
  hint: string;
  inventoryCount: number;
  agentCount: number;
  gateCount: number;
  scriptCount: number;
  onSwitchView: (next: GraphView) => void;
  onToggleCompact: () => void;
  onToggleDirection: () => void;
  onToggleInspector: () => void;
  onRefresh: () => void;
  stepNodes: SkillNode[];
  onGoToStep: (id: string) => void;
  stepSearchRef: Ref<HTMLInputElement>;
}

function countLabel(compact: boolean, count: number): string {
  if (compact) {
    return "shown";
  }
  return count === 1 ? "step" : "steps";
}

function refreshClass(stale: boolean): string {
  return stale ? "toolbar-btn refresh-btn is-stale" : "toolbar-btn refresh-btn";
}

function refreshLabel(stale: boolean): string {
  return stale ? "Refresh · files changed" : "Refresh";
}

function RefreshIcon(): ReactElement {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M13 8a5 5 0 1 1-1.4-3.5M13 2.8v2.7h-2.7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function InspectorIcon(): ReactElement {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <rect x="2" y="2.5" width="12" height="11" rx="2" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M10 2.5v11" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

function FlowStats(props: AppToolbarProps): ReactElement | null {
  if (props.view !== "flow") {
    return null;
  }
  const pills: { label: string; count: number }[] = [
    { label: countLabel(props.compact, props.inventoryCount), count: props.inventoryCount },
  ];
  if (props.agentCount > 0) {
    pills.push({ label: props.agentCount === 1 ? "agent" : "agents", count: props.agentCount });
  }
  if (props.scriptCount > 0) {
    pills.push({ label: props.scriptCount === 1 ? "script" : "scripts", count: props.scriptCount });
  } else if (props.gateCount > 0) {
    pills.push({ label: props.gateCount === 1 ? "gate" : "gates", count: props.gateCount });
  }
  return (
    <div className="toolbar-metrics">
      {pills.map((pill) => (
        <span key={pill.label} className="stat">
          <strong>{pill.count}</strong>
          <span>{pill.label}</span>
        </span>
      ))}
    </div>
  );
}

function CompactButton(props: AppToolbarProps): ReactElement | null {
  if (props.view !== "flow") {
    return null;
  }
  return (
    <button
      type="button"
      className={props.compact ? "toolbar-btn active" : "toolbar-btn"}
      onClick={props.onToggleCompact}
    >
      Compact
    </button>
  );
}

function DirectionButton(props: AppToolbarProps): ReactElement | null {
  if (props.view !== "flow" || props.compact) {
    return null;
  }
  const label = props.direction === "LR" ? "left to right" : "top to bottom";
  return (
    <button type="button" className="toolbar-btn" onClick={props.onToggleDirection}>
      Layout {label}
    </button>
  );
}

function InspectorToggleButton(props: AppToolbarProps): ReactElement {
  return (
    <button
      type="button"
      className={props.inspectorOpen ? "toolbar-btn inspector-toggle active" : "toolbar-btn inspector-toggle"}
      onClick={props.onToggleInspector}
      aria-expanded={props.inspectorOpen}
      aria-label={props.inspectorOpen ? "Inspector" : "Show inspector"}
      title={props.inspectorOpen ? "Hide inspector" : "Show inspector"}
    >
      <InspectorIcon />
      <span>Inspector</span>
    </button>
  );
}

function StepSearch(props: AppToolbarProps): ReactElement | null {
  if (props.view !== "flow" || props.stepNodes.length === 0) {
    return null;
  }
  return <GoToStep nodes={props.stepNodes} onGo={props.onGoToStep} inputRef={props.stepSearchRef} />;
}

function ToolbarStats(props: AppToolbarProps): ReactElement {
  return (
    <div className="toolbar-stats">
      <StepSearch {...props} />
      <FlowStats {...props} />
      <div className="toolbar-actions">
        <button type="button" className={refreshClass(props.stale)} onClick={props.onRefresh}>
          <RefreshIcon />
          <span>{refreshLabel(props.stale)}</span>
        </button>
        <CompactButton {...props} />
        <DirectionButton {...props} />
        <InspectorToggleButton {...props} />
      </div>
    </div>
  );
}

export function toolbarProps(input: {
  state: ViewState;
  model: AppViewModel;
  onRefresh: () => void;
  stepSearchRef: Ref<HTMLInputElement>;
}): AppToolbarProps {
  const { state, model, onRefresh, stepSearchRef } = input;
  return {
    skillName: state.graph.skillName,
    view: state.view,
    stale: state.stale,
    compact: state.compact,
    direction: state.direction,
    inspectorOpen: state.inspectorOpen,
    hint: model.hint,
    inventoryCount: model.inventoryCount,
    agentCount: model.agentCount,
    gateCount: model.gateCount,
    scriptCount: model.scriptCount,
    onSwitchView: state.switchView,
    onToggleCompact: state.toggleCompact,
    onToggleDirection: state.toggleDirection,
    onToggleInspector: () => {
      state.setInspectorOpen((value) => !value);
    },
    onRefresh,
    stepNodes: nodesPresentOnFlow(model.display.nodes, model.flow.nodes),
    onGoToStep: state.goToNode,
    stepSearchRef,
  };
}

export function AppToolbar(props: AppToolbarProps): ReactElement {
  return (
    <header className="toolbar">
      <div className="toolbar-lead">
        <div className="title-row">
          <h1>{props.skillName || "Graphtale"}</h1>
          <ViewTabs view={props.view} onChange={props.onSwitchView} />
        </div>
        {props.hint ? <p className="hint toolbar-hint">{props.hint}</p> : null}
      </div>
      <ToolbarStats {...props} />
    </header>
  );
}
