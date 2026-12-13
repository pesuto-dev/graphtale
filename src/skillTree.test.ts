import * as os from "node:os";
import * as path from "node:path";
import { expect, it, vi } from "vitest";
import type { ExtensionContext } from "vscode";
import { skillGroupId, skillMatchesFilter } from "./skillTreeGroups";
import { registerSkillTree, SkillTreeProvider } from "./skillTree";

interface MenuSkill {
  type: "skill";
  groupId: "workspace";
  skill: { id: string; name: string; description: string; rootPath: string };
}

const host = vi.hoisted(() => ({
  selection: [] as MenuSkill[],
  commands: new Map<string, (node?: MenuSkill) => Promise<void>>(),
  clipboard: vi.fn((_text: string) => Promise.resolve()),
  revealed: [] as string[],
}));

vi.mock("vscode", () => {
  const noop = (): void => {
    return;
  };
  return {
    EventEmitter: class {
      event = noop;
      fire = noop;
      dispose = noop;
    },
    TreeItem: class {
      constructor(public label: string, public collapsibleState: number) {}
    },
    TreeItemCollapsibleState: { None: 0, Expanded: 1 },
    ThemeIcon: class {
      constructor(public id: string) {}
    },
    Uri: { file: (fsPath: string) => ({ fsPath }) },
    env: { clipboard: { writeText: host.clipboard } },
    window: {
      createTreeView: () => ({
        get selection() { return host.selection; },
        dispose: noop,
      }),
      setStatusBarMessage: noop,
    },
    commands: {
      registerCommand: (id: string, handler: (node?: MenuSkill) => Promise<void>) => {
        host.commands.set(id, handler);
        return { dispose: noop };
      },
      executeCommand: (command: string, uri?: { fsPath: string }) => {
        if (command === "revealFileInOS" && uri) host.revealed.push(uri.fsPath);
        return Promise.resolve();
      },
    },
    workspace: { workspaceFolders: [] },
  };
});

it("classifies workspace, user, and plugin skill roots", () => {
  const home = path.join(os.tmpdir(), "graphtale-home");
  const workspace = path.join(os.tmpdir(), "graphtale-ws");
  expect(
    skillGroupId(path.join(workspace, ".cursor", "skills", "demo"), {
      workspaceFolders: [workspace],
      homedir: home,
    }),
  ).toBe("workspace");
  expect(
    skillGroupId(path.join(home, ".codex", "skills", "demo"), {
      workspaceFolders: [workspace],
      homedir: home,
    }),
  ).toBe("user");
  expect(
    skillGroupId(path.join(home, ".claude", "plugins", "cache", "org", "plug", "skills", "demo"), {
      workspaceFolders: [workspace],
      homedir: home,
    }),
  ).toBe("plugin");
});

it("filters skills by name, description, or relative path", () => {
  const home = path.join(os.tmpdir(), "graphtale-filter-home");
  const workspace = path.join(os.tmpdir(), "graphtale-filter-ws");
  const skill = {
    id: "demo",
    name: "ticket-helper",
    description: "Triages support tickets",
    rootPath: path.join(workspace, ".agents", "skills", "ticket-helper"),
  };
  const options = { workspaceFolders: [workspace], homedir: home };
  expect(skillMatchesFilter(skill, "ticket", options)).toBe(true);
  expect(skillMatchesFilter(skill, "support", options)).toBe(true);
  expect(skillMatchesFilter(skill, ".agents/skills", options)).toBe(true);
  expect(skillMatchesFilter(skill, "mermaid", options)).toBe(false);
});

function menuSkill(name: string): MenuSkill {
  return {
    type: "skill",
    groupId: "workspace",
    skill: { id: name, name, description: "", rootPath: `/graphtale-tree/${name}` },
  };
}

/** Same spelling as the tree description: resolved path, forward slashes. */
function shownPath(rootPath: string): string {
  return path.resolve(rootPath).replaceAll("\\", "/");
}

it("copies and reveals the clicked skill when it is outside the selection", async () => {
  const subscriptions: { dispose(): void }[] = [];
  registerSkillTree({ subscriptions } as unknown as ExtensionContext, new SkillTreeProvider());
  const alpha = menuSkill("alpha");
  const beta = menuSkill("beta");
  const gamma = menuSkill("gamma");
  host.selection = [alpha, beta];
  host.clipboard.mockClear();
  host.revealed.length = 0;

  const copy = host.commands.get("graphtale.copySkillPath");
  const reveal = host.commands.get("graphtale.revealSkill");
  await copy?.(gamma);
  expect(host.clipboard.mock.calls.map((call) => call[0])).toEqual([shownPath(gamma.skill.rootPath)]);

  host.clipboard.mockClear();
  await copy?.(alpha);
  expect(host.clipboard.mock.calls.map((call) => call[0])).toEqual([
    `${shownPath(alpha.skill.rootPath)}\n${shownPath(beta.skill.rootPath)}`,
  ]);

  await reveal?.(gamma);
  expect(host.revealed).toEqual(["/graphtale-tree/gamma"]);
});
