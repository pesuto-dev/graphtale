import {
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MutableRefObject,
  type PointerEvent,
  type RefObject,
} from "react";

export type InspectorDock = "side" | "bottom";

export interface ResizeHandleProps {
  onPointerDown: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerCancel: (event: PointerEvent<HTMLDivElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  onDoubleClick: () => void;
}

export interface InspectorResizeState {
  dock: InspectorDock;
  size: number;
  min: number;
  max: number;
  dragging: boolean;
  panelStyle: CSSProperties;
  handleProps: ResizeHandleProps;
}

const DEFAULT_SIDE_WIDTH = 360;
const MIN_SIDE_WIDTH = 260;
const MAX_SIDE_WIDTH = 640;
const MAX_SIDE_RATIO = 0.65;

const DEFAULT_BOTTOM_HEIGHT = 260;
const MIN_BOTTOM_HEIGHT = 150;
const MAX_BOTTOM_HEIGHT = 520;
const MAX_BOTTOM_RATIO = 0.72;

const KEY_STEP = 24;

interface DragOrigin {
  pointerId: number;
  startPos: number;
  startSize: number;
}

interface HandlerInput {
  dock: InspectorDock;
  size: number;
  dragRef: MutableRefObject<DragOrigin | null>;
  setSize: (next: number) => void;
  resetSize: () => void;
  setDragging: (dragging: boolean) => void;
}

function boundsFor(dock: InspectorDock, container: HTMLDivElement | null): { min: number; max: number } {
  if (dock === "side") {
    const ratioMax = container ? Math.floor(container.clientWidth * MAX_SIDE_RATIO) : MAX_SIDE_WIDTH;
    const max = Math.max(MIN_SIDE_WIDTH, Math.min(MAX_SIDE_WIDTH, ratioMax));
    return { min: MIN_SIDE_WIDTH, max };
  }
  const ratioMax = container ? Math.floor(container.clientHeight * MAX_BOTTOM_RATIO) : MAX_BOTTOM_HEIGHT;
  const max = Math.max(MIN_BOTTOM_HEIGHT, Math.min(MAX_BOTTOM_HEIGHT, ratioMax));
  return { min: MIN_BOTTOM_HEIGHT, max };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function keyDelta(dock: InspectorDock, key: string): number {
  if (dock === "side") {
    if (key === "ArrowLeft") return KEY_STEP;
    if (key === "ArrowRight") return -KEY_STEP;
    return 0;
  }
  if (key === "ArrowUp") return KEY_STEP;
  if (key === "ArrowDown") return -KEY_STEP;
  return 0;
}

function pointerAxis(dock: InspectorDock, event: PointerEvent<HTMLDivElement>): number {
  return dock === "side" ? event.clientX : event.clientY;
}

function createResizeHandlers(input: HandlerInput): ResizeHandleProps {
  const stopDrag = (event: PointerEvent<HTMLDivElement>): void => {
    if (input.dragRef.current?.pointerId !== event.pointerId) {
      return;
    }
    input.dragRef.current = null;
    input.setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return {
    onPointerDown: (event) => {
      if (event.button !== 0) {
        return;
      }
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      input.dragRef.current = {
        pointerId: event.pointerId,
        startPos: pointerAxis(input.dock, event),
        startSize: input.size,
      };
      input.setDragging(true);
    },
    onPointerMove: (event) => {
      const drag = input.dragRef.current;
      if (drag?.pointerId !== event.pointerId) {
        return;
      }
      input.setSize(drag.startSize + (drag.startPos - pointerAxis(input.dock, event)));
    },
    onPointerUp: stopDrag,
    onPointerCancel: stopDrag,
    onKeyDown: (event) => {
      if (event.key === "Home") {
        event.preventDefault();
        input.resetSize();
        return;
      }
      const delta = keyDelta(input.dock, event.key);
      if (delta !== 0) {
        event.preventDefault();
        input.setSize(input.size + delta);
      }
    },
    onDoubleClick: input.resetSize,
  };
}

/** Manages side/bottom docking and drag/keyboard resizing for the Inspector pane. */
export function useInspectorResize(
  narrow: boolean,
  workspaceRef: RefObject<HTMLDivElement>,
): InspectorResizeState {
  const dock: InspectorDock = narrow ? "bottom" : "side";
  const [sideWidth, setSideWidth] = useState(DEFAULT_SIDE_WIDTH);
  const [bottomHeight, setBottomHeight] = useState(DEFAULT_BOTTOM_HEIGHT);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<DragOrigin | null>(null);

  const bounds = boundsFor(dock, workspaceRef.current);
  const size = clamp(dock === "side" ? sideWidth : bottomHeight, bounds.min, bounds.max);
  const setSize = (next: number): void => {
    const clamped = clamp(next, bounds.min, bounds.max);
    if (dock === "side") {
      setSideWidth(clamped);
    } else {
      setBottomHeight(clamped);
    }
  };
  const resetSize = (): void => {
    setSize(dock === "side" ? DEFAULT_SIDE_WIDTH : DEFAULT_BOTTOM_HEIGHT);
  };
  const handleProps = createResizeHandlers({ dock, size, dragRef, setSize, resetSize, setDragging });
  const panelStyle: CSSProperties =
    dock === "side" ? { width: `${String(size)}px` } : { height: `${String(size)}px` };
  return { dock, size, min: bounds.min, max: bounds.max, dragging, panelStyle, handleProps };
}
