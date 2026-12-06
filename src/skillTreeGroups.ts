import * as path from "node:path";
import type { CatalogSkill } from "./shared/protocol";
import { skillLocationLabel } from "./discover";

export type SkillGroupId = "workspace" | "user" | "plugin";

export const GROUP_ORDER: SkillGroupId[] = ["workspace", "user", "plugin"];

export const GROUP_LABEL: Record<SkillGroupId, string> = {
  workspace: "Workspace",
  user: "User",
  plugin: "Plugins",
};

/** Where a skill root belongs in the Skills sidebar. */
export function skillGroupId(
  rootPath: string,
  options: { workspaceFolders: string[]; homedir: string },
): SkillGroupId {
  const resolved = path.resolve(rootPath);
  const home = path.resolve(options.homedir);
  const pluginRoot = path.join(home, ".claude", "plugins");
  if (resolved === pluginRoot || resolved.startsWith(pluginRoot + path.sep)) {
    return "plugin";
  }
  for (const folder of options.workspaceFolders) {
    const workspace = path.resolve(folder);
    if (resolved === workspace || resolved.startsWith(workspace + path.sep)) {
      return "workspace";
    }
  }
  return "user";
}

export function skillMatchesFilter(
  skill: CatalogSkill,
  filter: string,
  options: { workspaceFolders: string[]; homedir: string },
): boolean {
  if (!filter) {
    return true;
  }
  const haystack = [
    skill.name,
    skill.description,
    skillLocationLabel(skill.rootPath, options),
    skill.rootPath,
  ]
    .join("\n")
    .toLowerCase();
  return haystack.includes(filter);
}
