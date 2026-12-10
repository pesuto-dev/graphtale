import { describe, expect, it } from "vitest";
import { emDashFailure, emDashHits, proseFiles } from "./emDashProse";

describe("emDashHits", () => {
  it("names the line that contains an em dash", () => {
    const hits = emDashHits([{ path: "README.md", text: "ok\nSee \u2014 this\n" }]);
    expect(hits).toEqual([{ path: "README.md", line: 2, text: "See \u2014 this" }]);
  });
});

describe("proseFiles", () => {
  it("rejects an em dash in user-facing prose or webview UI text", () => {
    const hits = emDashHits(proseFiles(process.cwd()));
    expect(hits, emDashFailure(hits)).toEqual([]);
  });
});
