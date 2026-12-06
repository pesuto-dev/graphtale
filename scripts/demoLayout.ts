/** Flow docks the inspector at the bottom below this webview width. */
export const FLOW_MIN_WIDTH = 720;

/** SKILL.md column. Flow takes the rest, side by side. */
export const SKILL_GROUP_RATIO = 0.35;
export const FLOW_GROUP_RATIO = 0.65;

/** VS Code keybinding that applies {@link editorLayoutArg}. Same chord on macOS and Linux. */
export const EDITOR_LAYOUT_KEY = "ctrl+alt+shift+l";
export const EDITOR_LAYOUT_PRESS = "Control+Alt+Shift+L";

export interface EditorLayoutGroup {
  size: number;
}

/** `orientation` 0 lays groups out from left to right. */
export interface EditorLayoutArg {
  orientation: 0;
  groups: [EditorLayoutGroup, EditorLayoutGroup];
}

export function editorLayoutArg(): EditorLayoutArg {
  return {
    orientation: 0,
    groups: [{ size: SKILL_GROUP_RATIO }, { size: FLOW_GROUP_RATIO }],
  };
}

/**
 * Flow's share of the editor area when the activity bar and primary side bar
 * are hidden, so the editor area is the window width. A 1600px window gives
 * Flow 1040px, above the 720px inspector breakpoint.
 */
export function flowPaneWidth(windowWidth: number): number {
  return Math.round(windowWidth * FLOW_GROUP_RATIO);
}

export function flowTooNarrowMessage(width: number): string {
  return [
    `Flow webview is ${String(width)}px wide, under ${String(FLOW_MIN_WIDTH)}px, so the inspector docks at the bottom.`,
    "The demo uses a 35/65 editor split (SKILL.md / Flow) with the side bar and activity bar hidden.",
  ].join(" ");
}

export function flowWidthLog(width: number): string {
  return `Flow webview is ${String(width)}px wide (35/65 split, side inspector from ${String(FLOW_MIN_WIDTH)}px).`;
}
