# Adopt `agentskills.io` + standard Markdown & Mermaid instead of a custom P/N standard

Status: accepted, 2026-12-06. Supersedes ADR 0011's P/N target format while keeping its ownership, backup, and verifier safeguards.

## Context

The open **[agentskills.io](https://agentskills.io)** specification (under the Linux Foundation's Agentic AI Foundation) has become the cross-tool standard for Agent Skills across Claude Code, Cursor, GitHub Copilot, Codex, and Gemini CLI. It standardizes skill packaging (`SKILL.md`, `scripts/`, `references/`, `assets/`, `.agents/skills/`, `.github/skills/`) and YAML frontmatter while intentionally leaving the Markdown body free-form.

In practice, skill authors express linear flows with numbered lists, Markdown checklists (`- [ ]`), and `Step 1:` / `Phase 1:` headings, and express branching flows with standard **Mermaid flowcharts** (` ```mermaid ` `flowchart TD`).

ADR 0011 previously steered fix prompts toward a Graphtale-specific `P / N1 / N2` + `## Connections` format in `references/workflow.md`. Pushing authors to adopt a tool-specific DSL creates unnecessary friction and lock-in for shared or open-source skills.

## Decision

1. **Replace the custom `P/N` standard** as the target in `docs/skill-standard.md`, `src/repairPlan.ts`, `src/repairWorkflow.ts`, and `src/shared/protocol.ts`:
   - Linear workflows use standard Markdown numbered lists (`1.`), checklists (`- [ ]`), or numbered / `Step 1:` / `Phase 1:` headings under common `agentskills.io` section headings (`Workflow`, `Instructions`, `Process`, `Execution`, `Checklist`, etc., matching either prefix or suffix).
   - Branching or multi-list workflows use a standard **Mermaid `flowchart TD`** block directly in `SKILL.md` (or in an existing linked `workflow.md`), which renders natively in GitHub, VS Code, Cursor, and for AI agents without Graphtale.
2. **Adopt `.github/skills`** in skill discovery and read scope alongside `.agents/skills`, `.cursor/skills`, `.claude/skills`, and `.codex/skills`.
3. **Fix level-1 `#` title skip-word hiding** so skills titled `# Release notes` or `# Options pricing` parse normally.
4. **Keep the legacy `P/N` parser (`src/procedurePn.ts`) silently as a fallback** so existing skills using `P/N` continue to render without breaking, while no longer promoting `P/N` in docs or new fix prompts.

## Consequences

- Existing `agentskills.io` skills using checklists, `Step 1:` headings, suffix headings (`## Execution Workflow`), or Mermaid flowcharts reach high-confidence Flow without any modification.
- Fix prompts suggest only universal Markdown/Mermaid additions that remain valuable even without Graphtale installed.
- `src/skillStandard.test.ts` verifies that all examples in `docs/skill-standard.md` (plain list, checklist, and Mermaid branches) parse as high-confidence Flow.
