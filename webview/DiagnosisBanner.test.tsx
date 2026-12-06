/** @vitest-environment jsdom */
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyDiagnosis } from "@shared/protocol";
import { DiagnosisBanner } from "./DiagnosisBanner";

afterEach(() => {
  cleanup();
});

const headings = {
  ...emptyDiagnosis(),
  confidence: "partial" as const,
  message: [
    "heuristic: headings, no order.",
    "SKILL.md has numbered lists under headings Flow does not read as steps.",
    "No edge between these steps states an execution order.",
  ].join(" "),
  rewriteExample: "Before:\n## Gather\n\nAfter:\n1. Gather",
};

describe("DiagnosisBanner", () => {
  it("keeps findings and the rewrite example closed until asked", async () => {
    const user = userEvent.setup();
    render(<DiagnosisBanner diagnosis={headings} copyState="idle" onCopy={vi.fn()} />);
    expect(screen.getByText("Order is inferred")).toBeTruthy();
    expect(screen.queryByText(/numbered lists/)).toBeNull();
    expect(screen.queryByText(/Before:/)).toBeNull();

    await user.click(screen.getByRole("button", { name: "Findings (2)" }));
    expect(screen.getByText(/numbered lists/)).toBeTruthy();
    expect(screen.queryByText(/heuristic/)).toBeNull();

    await user.click(screen.getByRole("button", { name: "Show rewrite example" }));
    expect(screen.getByText(/Before:/)).toBeTruthy();
  });

  it("copies from the strip without offering file or catalog actions", () => {
    const onCopy = vi.fn();
    render(<DiagnosisBanner diagnosis={headings} copyState="idle" onCopy={onCopy} />);
    screen.getByRole("button", { name: "Copy fix prompt" }).click();
    expect(onCopy).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Open SKILL.md" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Inspect files in Catalog" })).toBeNull();
  });
});
