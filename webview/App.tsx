import { useRef, type ReactElement } from "react";
import { ReactFlowProvider } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { deriveAppView } from "./appModel";
import { AppToolbar, toolbarProps } from "./AppToolbar";
import { FlowPane } from "./FlowPane";
import { Inspector } from "./Inspector";
import { useFindShortcut } from "./useFindShortcut";
import { useHostMessages } from "./useHostMessages";
import { useInspectorResize, type InspectorResizeState } from "./useInspectorResize";
import { useViewState } from "./useViewState";
import { viewPanelId, viewTabId } from "./ViewTabs";
import { vscode } from "./vscode";

export function App(): ReactElement {
  return (
    <ReactFlowProvider>
      <AppShell />
    </ReactFlowProvider>
  );
}

function InspectorSash({ resize }: { resize: InspectorResizeState }): ReactElement {
  const orientation = resize.dock === "side" ? "vertical" : "horizontal";
  const dragClass = resize.dragging ? " is-dragging" : "";
  return (
    <div
      className={`inspector-sash inspector-sash-${resize.dock}${dragClass}`}
      role="separator"
      tabIndex={0}
      aria-orientation={orientation}
      aria-label="Resize inspector"
      aria-valuenow={resize.size}
      aria-valuemin={resize.min}
      aria-valuemax={resize.max}
      title="Drag to resize · Double-click to reset"
      {...resize.handleProps}
    />
  );
}

function AppShell(): ReactElement {
  const state = useViewState();
  useHostMessages(state);
  const model = deriveAppView(state);
  const catalogSearchRef = useRef<HTMLInputElement>(null);
  const stepSearchRef = useRef<HTMLInputElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const resize = useInspectorResize(state.narrow, workspaceRef);
  useFindShortcut(state.view, catalogSearchRef, stepSearchRef);
  const refresh = (): void => {
    vscode.postMessage({ type: "refresh" });
  };
  const toggleInspector = (): void => {
    state.setInspectorOpen((value) => !value);
  };
  const workspaceClass = `workspace workspace-${resize.dock}${resize.dragging ? " is-resizing" : ""}`;
  return (
    <div className="app">
      <AppToolbar {...toolbarProps({ state, model, onRefresh: refresh, stepSearchRef })} />
      <div ref={workspaceRef} className={workspaceClass}>
        <div
          className="main main-procedure"
          role="tabpanel"
          id={viewPanelId(state.view)}
          aria-labelledby={viewTabId(state.view)}
        >
          <FlowPane state={state} model={model} onRefresh={refresh} searchRef={catalogSearchRef} />
        </div>
        {state.inspectorOpen ? (
          <>
            <InspectorSash resize={resize} />
            <Inspector
              open={state.inspectorOpen}
              dock={resize.dock}
              panelStyle={resize.panelStyle}
              onToggle={toggleInspector}
              node={model.selected}
              content={state.content}
              edges={model.display.edges}
              nodes={model.display.nodes}
              onSelectNode={state.selectNode}
            />
          </>
        ) : null}
      </div>
    </div>
  );
}
