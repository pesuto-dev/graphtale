/** Flow docks the inspector at the bottom below this webview width. */
export const FLOW_MIN_WIDTH = 720;

/** Width the demo aims for so From/Next sit beside the graph. */
export const FLOW_TARGET_WIDTH = 900;

export function flowTooNarrowMessage(width: number): string {
  return [
    `Flow webview is ${String(width)}px wide, under ${String(FLOW_MIN_WIDTH)}px, so the inspector docks at the bottom.`,
    `The demo needs the Flow pane at least ${String(FLOW_TARGET_WIDTH)}px wide.`,
    "Close the primary side bar and panel, hide the activity bar, and widen the Flow editor group.",
  ].join(" ");
}

export function flowWidthLog(width: number): string {
  return `Flow webview is ${String(width)}px wide (side inspector from ${String(FLOW_MIN_WIDTH)}px, target ${String(FLOW_TARGET_WIDTH)}px).`;
}

/** Pixels to drag the editor sash left so Flow reaches the target. Zero when it is already wide enough. */
export function sashShiftPx(flowWidth: number, targetWidth: number): number {
  if (!Number.isFinite(flowWidth) || flowWidth >= targetWidth) return 0;
  return Math.ceil(targetWidth - flowWidth);
}
