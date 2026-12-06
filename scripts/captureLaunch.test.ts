import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { workbenchEnv, workbenchLaunchArgs, writeUserSettings } from "./captureLaunch";

const paths = {
  workspaceDir: "/tmp/graphtale-demo-ws",
  extensionRoot: "/repo",
  userDataDir: "/tmp/user-data",
  extensionsDir: "/tmp/extensions",
  port: 9222,
  width: 1280,
  height: 800,
};

describe("workbenchLaunchArgs", () => {
  it("starts a clean window on a DevTools port with the extension loaded", () => {
    const args = workbenchLaunchArgs(paths);
    expect(args[0]).toBe(paths.workspaceDir);
    expect(args).toContain("--extensionDevelopmentPath=/repo");
    expect(args).toContain("--user-data-dir=/tmp/user-data");
    expect(args).toContain("--extensions-dir=/tmp/extensions");
    expect(args).toContain("--remote-debugging-port=9222");
    expect(args).toContain("--disable-extensions");
    expect(args).toContain("--window-size=1280,800");
  });
});

describe("workbenchEnv", () => {
  it("does not leave Electron in Node mode", () => {
    const env = workbenchEnv({ ELECTRON_RUN_AS_NODE: "1", PATH: "/bin" });
    expect(env.ELECTRON_RUN_AS_NODE).toBeUndefined();
    expect(env.PATH).toBe("/bin");
  });
});

describe("writeUserSettings", () => {
  it("writes a trust-disabled profile", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "demo-settings-"));
    writeUserSettings(dir);
    const settings = fs.readFileSync(path.join(dir, "User", "settings.json"), "utf8");
    expect(settings).toContain("\"security.workspace.trust.enabled\": false");
    expect(settings).toContain("\"editor.minimap.enabled\": false");
    expect(settings).toContain("\"editor.fontSize\": 13");
    expect(settings).toContain("\"workbench.activityBar.location\": \"hidden\"");
    expect(settings).toContain("\"workbench.panel.opensMaximized\": \"never\"");
    const bindings = fs.readFileSync(path.join(dir, "User", "keybindings.json"), "utf8");
    expect(bindings).toContain("\"command\": \"vscode.setEditorLayout\"");
    expect(bindings).toContain("\"size\": 0.35");
    expect(bindings).toContain("\"size\": 0.65");
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
