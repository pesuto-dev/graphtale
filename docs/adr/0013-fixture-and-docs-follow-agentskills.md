# Fixture corpus and docs follow agentskills Markdown & Mermaid

Status: accepted, 2026-12-06. Extends [ADR 0012](0012-adopt-agentskills-and-mermaid.md). Complements [ADR 0011](0011-repair-skills-to-a-standard.md) (ownership, backup, verifier) while confirming that ADR 0011's P/N target format is superseded.

## Context

ADR 0012 replaced Graphtale's custom `P / N1 / N2` + `## Connections` target with standard Markdown and Mermaid. The parser, repair prompts, and skill-standard docs already follow that decision. The on-disk fixture corpus, preview default, and several docs still teach or demonstrate P/N as the primary Flow shape, which undercuts the public story before rollout.

## Decision

1. **Corpus target:** demo skills, release samples used as the new-format story, and the default preview skill use Mermaid flowcharts, numbered lists, checklists, or Step/Phase headings — not P/N.
2. **Legacy keep-list:** `fixtures/analyse-ticket-pn` and `fixtures/parser-regressions/pn-cooking` remain committed P/N goldens for silent-fallback regression. Other intentional P/N unit fixtures may stay in tests without living under the public demo story.
3. **Preview default:** a committed Mermaid branching skill under `fixtures/` (not a temp-dir-only example).
4. **Docs:** repair and coverage docs describe Markdown/Mermaid as the target and P/N only as a silent fallback. ADR 0011's ownership, backup, and verifier rules remain in force; only its P/N format and verifier wording are superseded by ADR 0012 / this ADR.
5. **Progress artefacts:** English plan and handoff under `docs/plans/` and `docs/handoffs/` track the migration phases.

## Consequences

- Screenshots and compact-layout demos may need DAG-equivalent Mermaid rewrites and test updates.
- New contributors see the same format agents and GitHub already render.
- Removing the P/N parser remains a separate, later decision.
