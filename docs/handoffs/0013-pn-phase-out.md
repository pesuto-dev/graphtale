# Handoff 0013 - P/N phase-out (fixtures & docs)

Plan: [0013-pn-phase-out](../plans/0013-pn-phase-out.md). ADR: [0013](../adr/0013-fixture-and-docs-follow-agentskills.md).

## Status

| Phase | Status | Notes |
| --- | --- | --- |
| 0 Plan / ADR | done | Plan, handoff, ADR 0013; ADR 0011 marked superseded on P/N target |
| 1 Docs sync | done | Docs/preview default no longer teach P/N as the repair target; legacy only as fallback |
| 2 Mermaid + checklist fixtures | done | `fixtures/mermaid-branches` (preview default) + `fixtures/checklist-release`; validate + corpus tests wired |
| 3 Demo / release migration | done | Demo + release `explicit-routing` / `mermaid-routing` → Mermaid; keep `analyse-ticket-pn`, `pn-cooking` |
| 4 Tests + verify | done | Suite green after Ben-approved fixes 1B–6; compact baseline → Mermaid PNG |
| 5 Clarity renames | done | `pn-chain`→`mermaid-chain`; `prose-pn-routing`→`mermaid-routing`; marketplace `*analyse-ticket*`→content names |

## Next action

None for 0013.

## Verification (2026-12-06, post-fixes)

| Check | Result |
| --- | --- |
| `npm test` | 407 passed, 3 skipped (also after clarity renames) |
| `npm run check` | ok |
| `npm run lint` | ok |
| `npm run validate` | 34 skills, 0 issues |
| Compact baseline | `assets/compact-baseline/mermaid-branches-compact.png` |
| Clarity names | `mermaid-chain`, `mermaid-routing`, `procedure-numbered-review.png`, `catalog-asset-report.png` |

## Applied Ben-approved fixes

1B Compact baseline retargeted to `fixtures/mermaid-branches` + PNG regen  
2 ADR 0011 Decision → Markdown/Mermaid repair  
3 user-skills README lists new fixtures  
4 release-sample-results synced (7 samples + mermaid-routing)  
5 compactLayout test title → Mermaid chain  
6a demo README shape wording  
6b `-->|"Bug | Change"|` + parser support for quoted pipe labels  

## Legacy keep-list

- `fixtures/analyse-ticket-pn/`
- `fixtures/parser-regressions/pn-cooking/`
- Unit tests that intentionally exercise the P/N fallback
