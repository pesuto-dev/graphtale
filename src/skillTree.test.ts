import * as os from "node:os";
import * as path from "node:path";
import { expect, it } from "vitest";
import { skillGroupId, skillMatchesFilter } from "./skillTreeGroups";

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
