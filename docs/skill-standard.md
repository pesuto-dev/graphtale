# Skill structure guide (`agentskills.io` + Markdown & Mermaid)

Graphtale does not invent its own skill format. It follows the open **[agentskills.io](https://agentskills.io)** specification (under the Linux Foundation Agentic AI Foundation) for skill packaging and frontmatter, and reads **standard Markdown and Mermaid** for step order.

When a skill's flow is partial, Graphtale's fix prompt clarifies it using standard Markdown or a Mermaid `flowchart TD` block — formats that work natively on GitHub, VS Code, Cursor, and for every coding agent without Graphtale. See [ADR 0012](adr/0012-adopt-agentskills-and-mermaid.md).

What the parser reads, including fallbacks and legacy `P/N` compatibility, is in [parser coverage](parser-coverage.md).

## Goal

- No Graphtale-specific syntax or sidecar flow files: the order lives in standard Markdown or Mermaid inside the skill itself.
- A repair changes structure, never meaning. Every step and every condition traces to text the skill already has.
- A small model can apply a repair and verify it without exploring the codebase.

## Skill packaging (`agentskills.io`)

- Required `SKILL.md` with YAML frontmatter (`name` and `description`), plus optional `scripts/`, `references/`, and `assets/` folders.
- Discovered from `.agents/skills`, `.github/skills`, `.cursor/skills`, `.claude/skills`, and `.codex/skills` (workspace or home) as well as installed Claude Code plugin caches.

## Where step order lives

| Skill shape | Recommended standard Markdown / Mermaid |
| --- | --- |
| One ordered list, no branches | `## Workflow` (or `## Instructions`, `## Process`, `## Checklist`, etc.) in `SKILL.md` with a numbered list (`1.`), checklist (`- [ ]`), or `## 1.` / `## Step 1:` headings |
| Conditional steps, choices, alternatives, modes, or several lists that connect | A standard Mermaid `flowchart TD` block inside `SKILL.md` (or an existing linked `references/workflow.md`) |
| No fixed order (a reference, a mode, or a router whose routes are independent) | Nowhere. Do not add an order the skill does not have |

A step section heading starts or ends with a recognized name: Workflow, First Steps, Procedure, Bootstrap, How it runs, Operations, Instructions, Usage, Steps, Getting started, Process, Execution, or Checklist (for example `## Execution Workflow`, `## Workflow: gate`, or `## Release Steps`).

## Plain ordered steps in `SKILL.md`

<!-- example-file: plain/SKILL.md -->
````markdown
---
name: plain-example
description: Writes a release note. Use when the user asks for release notes.
---

# Plain steps

## Workflow

1. Read the merged pull requests.
2. Group them by area.
3. Write the release note.
````

Checklists (`- [ ]`) and `Step 1:` / `Phase 1:` headings work the same way:

<!-- example-file: checklist/SKILL.md -->
````markdown
---
name: checklist-example
description: Verifies a release artifact before publishing. Use before tagging a release.
---

# Release verification

## Checklist

- [ ] Run the full test suite.
- [ ] Verify bundle sizes and licenses.
- [ ] Publish the signed archive.
````

A numbered or checklist step whose text contains one of these whole words gets no edge into or out of it: if, otherwise, unless, parallel, concurrently, alternatively, choose one, one of, go to, skip, repeat, until. That is deliberate: Graphtale does not guess what a condition means. Do not reword a step to avoid these words, because that changes what the agent does. Add a Mermaid `flowchart TD` block instead and put the condition on an arrow.

## Branches with standard Mermaid in `SKILL.md`

<!-- example-file: branches/SKILL.md -->
````markdown
---
name: branches-example
description: Prepares art handoffs and wires returned art in. Use for production pixel art.
---

# Art lanes

```mermaid
flowchart TD
  S1{"Pick lane"}
  S2["Stop creating production pixels"]
  S3["Write a handoff file"]
  S4["Wait for returned sources"]
  S5["Place the sources"]
  S6["Run scripts/bake.mjs"]
  S7["Run the audits"]
  S1 -->|new or replacement art| S2
  S1 -->|sources already made| S5
  S2 --> S3
  S3 --> S4
  S4 --> S5
  S5 -->|bake present| S6
  S5 -->|no bake| S7
  S6 --> S7
```

## Gate workflow (new art)

1. Stop creating production pixels.
2. Write a handoff file. If docs/art/ is missing, use a temporary path.
3. Wait for returned sources, then the integration lane.

## Integration workflow (art already made)

1. Place the sources.
2. Run bake if present.
3. Run the audits.
````

Rules for Mermaid flowcharts:

- Use a ` ```mermaid ` fence starting with `flowchart TD` (or `LR`, `TB`, `graph TD`), outside skip sections (`Examples`, `Notes`, `Reference`, etc.). Non-flowchart diagrams (`sequenceDiagram`, `classDiagram`, `erDiagram`) are ignored by Flow.
- Quote labels containing parentheses or special characters: `S1["Run build (release)"]`.
- Use `{Question?}` for branch/decision gates, `-->` for explicit edges, `-->|condition|` for labelled branches, and `-.->` for optional/inferred edges.
- Every node id is unique and appears in at least one arrow, with no cycles or self-loops.
- Mentioning a bundled script path (such as `scripts/bake.mjs`) in a node label links **Open referenced resource** directly to that script.

## What is not a step

Rules, principles, pitfalls, hard rejects, output sections, templates and examples are not steps, even when they are numbered. Put them under a heading such as Notes, Reference or Examples when they would otherwise be read as steps. Level-1 document titles (`# Release notes`) never hide the skill.

## Repairing without changing meaning

- Allowed: renaming one unrecognized step heading, adding a standard Mermaid `flowchart TD` block in `SKILL.md` (or an existing `workflow.md`), or registering a heading in another language in `~/.graphtale/languages.json`.
- Not allowed: rewording, adding or removing instructions, or adding steps the text does not imply.
- Every node and arrow label traces to a line in the skill. Whatever does not is new work, and an agent would now follow it.
- Repair at the source. A plugin install under `~/.claude/plugins/cache/` and a skill installed by the skills CLI under `~/.agents/skills/` are copies that an update overwrites. Repair the plugin's source repository or the upstream skill, then update.
- Back up first. Whoever repairs the skill copies the whole skill folder to `~/.graphtale/backups/<skill>/<date-time>/` before changing anything, checks the copy against the originals, and names the backup and its restore command afterwards. Never put a backup inside a skills folder or next to `SKILL.md`.
- Check the result: record the hash of every file in the skill folder first, then confirm that only the allowed changes appear in the diff.

## Other languages

Existing text may stay in its own language. When a skill already has numbered steps or a checklist under a heading in another language, register that heading in `~/.graphtale/languages.json` instead of renaming it; see [parser coverage](parser-coverage.md#languages).
