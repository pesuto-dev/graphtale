# Plan 0013 - Phase out P/N as the public target

Follows [ADR 0012](../adr/0012-adopt-agentskills-and-mermaid.md) and [ADR 0013](../adr/0013-fixture-and-docs-follow-agentskills.md). Progress lives in [handoff 0013](../handoffs/0013-pn-phase-out.md).

## Goal

Make agentskills.io Markdown (lists, checklists, Step/Phase headings) and Mermaid flowcharts the corpus, docs, and preview story. Keep a small legacy P/N set as a silent parser fallback with regression coverage.

## Decisions (locked)

1. **Fixtures:** migrate demo and release P/N samples to Mermaid (or lists). Keep `fixtures/analyse-ticket-pn` and `fixtures/parser-regressions/pn-cooking` as legacy goldens.
2. **Preview default:** a new on-disk Mermaid branching fixture.
3. **Docs language:** English only in repo docs, ADRs, plans, and handoffs.
4. **Agents:** subscription default (`auto` / omit model). Do not use Fable-named subagents.

## Phases

| Phase | Work | Acceptance |
| --- | --- | --- |
| 0 | Plan, handoff, ADR 0013; mark ADR 0011 P/N target superseded | Files exist; ADR cross-links correct |
| 1 | Docs sync: `parser-coverage`, `skill-locations`, ADR 0011, `AGENTS.md`, CHANGELOG wording that still teaches P/N as target | No doc teaches P/N as the repair target; legacy mentioned only as fallback |
| 2 | Add `fixtures/mermaid-branches` (preview default) and `fixtures/checklist-release`; wire preview script + AGENTS | `npm run validate` includes them; preview default is Mermaid; high-confidence Flow |
| 3 | Convert `fixtures/demo-skills` P/N workflows and release `explicit-routing` / `mermaid-routing` to Mermaid (same DAG shapes) | Compact/layout tests still pass; demo README updated |
| 5 | Rename historical `pn-*` demo/sample folders and marketplace `*analyse-ticket*` assets to content names | All refs updated; suite green |
| 4 | Tests/corpus/README updates; regenerate `webview/preview-data.json`; full `npm test` / `check` / `lint` / `validate` | Green suite; handoff marked done |

## Out of scope

- Removing `src/procedurePn.ts` or legacy diagnosis paths
- Regenerating marketplace PNG baselines unless a test fails without them
- Changing parser behaviour beyond fixture/docs alignment
