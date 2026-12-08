import { describe, expect, it } from "vitest";
import { ESLINT_EXCEPTION_ALLOWLIST } from "./eslint-exception-allowlist";
import { currentExceptionPairs, grownPairs, pairsFromSource, stalePairs } from "./eslintExceptions";

describe("pairsFromSource", () => {
  it("reads one file and one rule", () => {
    const source = 'export const temporaryExceptions = {\n  "src/a.ts": [\n    "complexity",\n  ],\n};\n';
    expect(pairsFromSource(source)).toEqual(["src/a.ts\tcomplexity"]);
  });
});

describe("grownPairs", () => {
  it("names the file to fix instead of a new exception", () => {
    expect(grownPairs(["src/new.ts\tmax-lines"], [])).toEqual([
      "src/new.ts suppresses max-lines. Fix src/new.ts so max-lines passes. Do not add it to eslint.exceptions.mjs.",
    ]);
  });
});

describe("eslint.exceptions.mjs", () => {
  const actual = currentExceptionPairs();

  it("rejects a file or rule that is not already frozen", () => {
    expect(grownPairs(actual, ESLINT_EXCEPTION_ALLOWLIST)).toEqual([]);
  });

  it("drops an allowlist pair once the exception is gone", () => {
    expect(stalePairs(actual, ESLINT_EXCEPTION_ALLOWLIST)).toEqual([]);
  });
});
