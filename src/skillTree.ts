import * as os from "node:os";
import * as path from "node:path";
import * as vscode from "vscode";
import { discoverSkills, skillLocationLabel } from "./discover";
import type { CatalogSkill } from "./shared/protocol";
import {
  GROUP_LABEL,
  GROUP_ORDER,
  skillGroupId,
  skillMatchesFilter,
  type SkillGroupId,
} from "./skillTreeGroups";

const SKILL_FILE = "SKILL.md";

export type SkillTreeNode =
  | { type: "group"; id: SkillGroupId; label: string }
  | { type: "skill"; skill: CatalogSkill; groupId: SkillGroupId };

export class SkillTreeProvider implements vscode.TreeDataProvider<SkillTreeNode>, vscode.Disposable {
  private readonly emitter = new vscode.EventEmitter<SkillTreeNode | undefined>();
  readonly onDidChangeTreeData = this.emitter.event;
  private filter = "";

  refresh(): void {
    this.emitter.fire(undefined);
  }

  dispose(): void {
    this.emitter.dispose();
  }

  getFilter(): string {
    return this.filter;
  }

  setFilter(value: string): void {
    this.filter = value.trim().toLowerCase();
    void vscode.commands.executeCommand("setContext", "graphtale.skillsFiltered", this.filter.length > 0);
    this.refresh();
  }

  getTreeItem(element: SkillTreeNode): vscode.TreeItem {
    if (element.type === "group") {
      const item = new vscode.TreeItem(element.label, vscode.TreeItemCollapsibleState.Expanded);
      item.contextValue = "skillGroup";
      item.iconPath = new vscode.ThemeIcon(groupIcon(element.id));
      return item;
    }
    const skill = element.skill;
    const item = new vscode.TreeItem(skill.name, vscode.TreeItemCollapsibleState.None);
    item.description = skillLocationLabel(skill.rootPath, locationOptions());
    item.tooltip = skill.description ? `${skill.description}\n${skill.rootPath}` : skill.rootPath;
    item.contextValue = "skill";
    item.resourceUri = vscode.Uri.file(skill.rootPath);
    item.iconPath = new vscode.ThemeIcon("folder");
    item.command = {
      command: "graphtale.openSkill",
      title: "Open skill",
      arguments: [skill.rootPath],
    };
    return item;
  }

  getChildren(element?: SkillTreeNode): SkillTreeNode[] {
    if (element?.type === "skill") {
      return [];
    }
    const skills = filteredSkills(this.filter);
    if (element?.type === "group") {
      return skills
        .filter((entry) => entry.groupId === element.id)
        .map((entry) => ({ type: "skill" as const, skill: entry.skill, groupId: entry.groupId }));
    }
    return GROUP_ORDER.filter((id) => skills.some((entry) => entry.groupId === id)).map((id) => ({
      type: "group" as const,
      id,
      label: GROUP_LABEL[id],
    }));
  }
}

export function registerSkillTree(
  context: vscode.ExtensionContext,
  tree: SkillTreeProvider,
): vscode.TreeView<SkillTreeNode> {
  const view = vscode.window.createTreeView("graphtale.skills", {
    treeDataProvider: tree,
    canSelectMany: true,
    showCollapseAll: true,
  });
  context.subscriptions.push(
    view,
    vscode.commands.registerCommand("graphtale.filterSkills", async () => {
      const value = await vscode.window.showInputBox({
        prompt: "Filter Skills by name, path, or description",
        value: tree.getFilter(),
        placeHolder: "Leave empty to clear",
      });
      if (value === undefined) {
        return;
      }
      tree.setFilter(value);
    }),
    vscode.commands.registerCommand("graphtale.clearSkillFilter", () => {
      tree.setFilter("");
    }),
    vscode.commands.registerCommand("graphtale.copySkillPath", async (node?: SkillTreeNode) => {
      await copySkillPaths(selectedSkills(view, node));
    }),
    vscode.commands.registerCommand("graphtale.revealSkill", async (node?: SkillTreeNode) => {
      await revealPaths(selectedSkills(view, node).map((skill) => skill.rootPath));
    }),
    vscode.commands.registerCommand("graphtale.revealSkillFile", async (node?: SkillTreeNode) => {
      await revealPaths(
        selectedSkills(view, node).map((skill) => path.join(skill.rootPath, SKILL_FILE)),
      );
    }),
  );
  return view;
}

function groupIcon(id: SkillGroupId): string {
  switch (id) {
    case "workspace":
      return "root-folder";
    case "user":
      return "account";
    case "plugin":
      return "extensions";
    default: {
      const _exhaustive: never = id;
      return _exhaustive;
    }
  }
}

function locationOptions(): { workspaceFolders: string[]; homedir: string } {
  return { workspaceFolders: workspaceFolderPaths(), homedir: os.homedir() };
}

function workspaceFolderPaths(): string[] {
  return (vscode.workspace.workspaceFolders ?? []).map((folder) => folder.uri.fsPath);
}

function filteredSkills(filter: string): { skill: CatalogSkill; groupId: SkillGroupId }[] {
  const options = locationOptions();
  return discoverSkills({ workspaceFolders: options.workspaceFolders })
    .map((skill) => ({
      skill,
      groupId: skillGroupId(skill.rootPath, options),
    }))
    .filter((entry) => skillMatchesFilter(entry.skill, filter, options));
}

/** The multi-selection applies only when the context-menu skill is part of it. */
function selectedSkills(view: vscode.TreeView<SkillTreeNode>, node?: SkillTreeNode): CatalogSkill[] {
  const selected = view.selection.filter((entry): entry is SkillTreeNode & { type: "skill" } => entry.type === "skill");
  if (node?.type === "skill" && !selected.some((entry) => entry.skill.rootPath === node.skill.rootPath)) {
    return [node.skill];
  }
  return uniqueSkills(selected.map((entry) => entry.skill));
}

function uniqueSkills(skills: CatalogSkill[]): CatalogSkill[] {
  const seen = new Set<string>();
  const out: CatalogSkill[] = [];
  for (const skill of skills) {
    if (seen.has(skill.rootPath)) {
      continue;
    }
    seen.add(skill.rootPath);
    out.push(skill);
  }
  return out;
}

async function copySkillPaths(skills: CatalogSkill[]): Promise<void> {
  if (skills.length === 0) {
    return;
  }
  const options = locationOptions();
  const text = skills.map((skill) => skillLocationLabel(skill.rootPath, options)).join("\n");
  await vscode.env.clipboard.writeText(text);
  const suffix = skills.length === 1 ? text : `${String(skills.length)} paths`;
  void vscode.window.setStatusBarMessage(`Copied ${suffix}`, 2500);
}

async function revealPaths(paths: string[]): Promise<void> {
  for (const target of paths) {
    await vscode.commands.executeCommand("revealFileInOS", vscode.Uri.file(target));
  }
}
