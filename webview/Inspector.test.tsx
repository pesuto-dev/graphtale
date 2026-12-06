/** @vitest-environment jsdom */
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FileContentPayload, SkillEdge, SkillNode } from "@shared/protocol";

const { postMessage } = vi.hoisted(() => ({ postMessage: vi.fn() }));
vi.mock("./vscode", () => ({
  vscode: { postMessage },
}));

import { Inspector } from "./Inspector";

afterEach(() => {
  cleanup();
  postMessage.mockReset();
});

function sampleNode(overrides: Partial<SkillNode> = {}): SkillNode {
  return {
    id: "step:1",
    label: "1. Read request",
    kind: "reference",
    path: "/skills/review/SKILL.md",
    source: { path: "/skills/review/SKILL.md", startLine: 10, endLine: 14 },
    summary: "Read the request carefully.",
    uses: [
      { label: "template.md", targetId: "ref:template" },
      { label: "git diff" },
    ],
    ...overrides,
  };
}

describe("Inspector visibility", () => {
  it("renders nothing when closed", () => {
    const { container } = render(
      <Inspector
        open={false}
        dock="side"
        panelStyle={{ width: "360px" }}
        onToggle={() => undefined}
        node={sampleNode()}
        content={undefined}
        edges={[]}
        nodes={[]}
        onSelectNode={() => undefined}
      />,
    );
    expect(container.firstChild).toBeNull();
  });

  it("shows a clear empty state when open with no node selected", () => {
    render(
      <Inspector
        open
        dock="side"
        panelStyle={{ width: "360px" }}
        onToggle={() => undefined}
        node={undefined}
        content={undefined}
        edges={[]}
        nodes={[]}
        onSelectNode={() => undefined}
      />,
    );
    expect(screen.getByText("No step selected")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Hide inspector" })).toBeTruthy();
  });
});

describe("Inspector actions and navigation", () => {
  it("opens source/resource, navigates links, deduplicates summary, and closes on Escape", async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    const onSelectNode = vi.fn();
    const current = sampleNode({ resourcePath: "/skills/review/scripts/run.py" });
    const prev = sampleNode({ id: "skill-md", label: "SKILL.md", kind: "skill" });
    const next = sampleNode({ id: "step:2", label: "2. Gather files", kind: "script" });
    const edges: SkillEdge[] = [
      { from: "skill-md", to: "step:1", relationship: "explicit" },
      { from: "step:1", to: "step:2", relationship: "inferred", label: "when valid" },
    ];
    const content: FileContentPayload = {
      nodeId: "step:1",
      path: current.path,
      text: "Read the request carefully.\n\n- Check inputs",
    };

    render(
      <Inspector
        open
        dock="side"
        panelStyle={{ width: "360px" }}
        onToggle={onToggle}
        node={current}
        content={content}
        edges={edges}
        nodes={[prev, current, next]}
        onSelectNode={onSelectNode}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Open instruction" }));
    expect(postMessage).toHaveBeenCalledWith({ type: "openFile", nodeId: "step:1" });
    await user.click(screen.getByRole("button", { name: "Open referenced resource" }));
    expect(postMessage).toHaveBeenCalledWith({ type: "openFile", nodeId: "step:1", target: "resource" });

    expect(screen.getAllByText(/Read the request carefully\./)).toHaveLength(1);
    expect(screen.getByText("L10–14")).toBeTruthy();

    const nextBtn = screen.getByRole("button", { name: /2\. Gather files/ });
    expect(nextBtn.classList.contains("is-inferred")).toBe(true);
    await user.click(nextBtn);
    expect(onSelectNode).toHaveBeenCalledWith("step:2");

    await user.click(screen.getByRole("button", { name: /template\.md/ }));
    expect(onSelectNode).toHaveBeenCalledWith("ref:template");
    expect(screen.getByText("git diff").tagName).toBe("SPAN");

    await user.keyboard("{Escape}");
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});

describe("Inspector code preview", () => {
  it("renders non-markdown script files as plain code instead of Markdown headings", () => {
    const script = sampleNode({
      id: "scripts/report.py",
      label: "report.py",
      kind: "script",
      path: "/skills/review/scripts/report.py",
      source: undefined,
      summary: "",
      uses: [],
    });
    const content: FileContentPayload = {
      nodeId: script.id,
      path: script.path,
      text: "# python comment\nprint('ok')",
    };

    const { container } = render(
      <Inspector
        open
        dock="bottom"
        panelStyle={{ height: "260px" }}
        onToggle={() => undefined}
        node={script}
        content={content}
        edges={[]}
        nodes={[script]}
        onSelectNode={() => undefined}
      />,
    );

    expect(container.querySelector("pre.inspector-code")).toBeTruthy();
    expect(container.querySelector("h1")).toBeNull();
  });
});
