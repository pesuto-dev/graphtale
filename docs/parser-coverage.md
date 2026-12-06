# Parser evidence for the public preview

Slice 1, 2026-09-05. Graphtale draws supported instruction structure; it does not
observe execution. Parsing never writes skill files.

## Supported structure

- Standard **Mermaid flowcharts** (` ```mermaid ` starting with `flowchart` or `graph`, e.g. `flowchart TD`) in `SKILL.md` or a linked `workflow.md`, outside skip sections. Supports node shapes (`[...]`, `(...)`, `([...])`, `{...}` as validation gates), explicit (`-->`) and inferred (`-.->`) edges, labelled branches (`-->|label|`, `-- label -->`), chains (`A --> B --> C`), ampersand fan-out/join (`A & B --> C`), and `subgraph ... end`. Non-flowchart Mermaid types (`sequenceDiagram`, `classDiagram`, `erDiagram`, etc.) are ignored. Cycles, self-loops, and disconnected nodes produce partial coverage with named source-line findings.
- Numbered Markdown headings (`## 1. Title`) and `Step 1:` / `Phase 1:` / `Stage 1:` / `Gate 1:` headings at levels 2–6. Sibling headings form a sequence; nested headings belong to their enclosing step. Unnumbered section boundaries end that sequence. Separate groups stay disconnected and receive partial coverage.
- Unindented numbered lists (`1.`) and Markdown checklists (`- [ ]`) under sections starting or ending with Workflow, First Steps, Procedure, Bootstrap, How it runs, Operations, Instructions, Usage, Steps, Getting started, Process, Execution, or Checklist (unless the heading contains a skip word). A bare list before any heading is also supported. Nested list items remain instruction text.
- Repeated Markdown `1.` items have separate internal IDs and retain their displayed numbers. Titles and source order are preserved.
- Legacy `P/N` rows in `workflow.md`, `operations.md`, or a document with a `Workflow` heading remain supported as a silent backwards-compatible fallback (see ADR 0012; new repairs target standard Markdown and Mermaid instead).
- Exact standalone arrow statements such as `N1 -> N2` or
  `N3 -> N5 (Question)` express P/N relationships. Multiple outgoing arrows express
  a fork; labels belong to their stated arrows. Arrows to absent or duplicate IDs,
  unsupported arrow expressions, disconnected components and cycles give partial
  coverage. Cyclic edges are omitted because the viewer lays out a DAG. The
  diagnosis names that cycle and the omitted edge, a duplicate step id and its
  lines, an arrow to a missing id with the arrow's source line, and a self-loop
  with its source line. A disconnected component stays partial and keeps the
  generic unresolved sentence when none of those findings apply.
- Numbered steps name why they are partial: each conditional step with the word
  and the line it is on (at most four, then a count), separate step lists with
  their first lines, and a list introduced as a choice.
- P/N diagram fences can state routes with visual markers: `parallel` and `barrier`
  create a fan-out and rejoin; a labeled `↓` or `┐` creates a labeled branch; `join`
  reconnects it. Ordinary rows form a sequence only inside such a marked diagram.
  Each derived edge refers to its marker or displayed target row. P/N tables without
  diagram markers remain unresolved.

Examples, alternatives, choices, options, notes and appendix sections are excluded,
along with skip headings registered in `~/.graphtale/languages.json` (see below).
Matching fence characters and lengths are respected; frontmatter retains its line
positions but is not scanned for steps. A leading byte-order mark is ignored, so
the frontmatter name still applies on LF and CRLF files. When the closing `---`
is missing, Flow warns and still reads the following instructions: the first
heading, numbered item, P/N row, or fence ends the unclosed block. Invalid YAML
is reported in the Flow diagnosis with the parser's file line when it has one.
The message names `SKILL.md` and omits source excerpts. Frontmatter that is not
a mapping, including a scalar or a list, warns as well. Any of these warnings keeps Flow confidence below
high. Conditional/looping language or a "choose one" introduction prevents
confident sequencing of the affected list. This conservative vocabulary is not a
general natural-language parser.

## Router heuristic

When none of the supported structures above match, a table or bullet list in
SKILL.md whose items point to at least two distinct local `.md` files (markdown
links or bare paths such as `recipes/day.md`) is shown as unordered branches.
Each branch is labeled with the first table cell or the link text, its summary is
the following text, its source range is that row, and the routed file is its
`resourcePath`. Only files inside the skill folder that exist count; SKILL.md
itself never does. Edges from SKILL.md are inferred and low confidence. The
diagnosis is `router: routes to files, no order`. The first qualifying block wins;
blocks under excluded headings are skipped. This check reads structure and paths,
not words, so it works in any language. It runs before the heading heuristic.

## Heading heuristic

When none of the supported structures above match, level-2 and level-3 headings
(`##` / `###`) are shown as unordered steps. Each step’s source range is that
heading line. The diagnosis is `heuristic: headings, no order`. Edges from the
source file to those steps are inferred; no edge between the steps states an
execution order. Examples, alternatives, choices, options, notes, reference,
and appendix headings are skipped, including headings nested under them.
Headings in frontmatter and code fences are ignored, as are `#` titles and
headings deeper than level 3. A document with no `##` or `###` heading keeps
the empty diagnosis. When numbered lists sit under headings that are not step
sections, the diagnosis names those headings with their lines and item counts
instead of saying there is no numbered list, and says when those lists contain
conditional wording.

A Mermaid flowchart, numbered list, checklist, or legacy P/N graph still wins,
including when it is found in a later candidate than a heading-only file. The
Flow banner shows this rewrite so an author can turn the same prose into an
ordered flow:

```text
Prose headings are not a procedure. Number the same work to get an ordered flow.

Before:
## Gather
Read the ticket and note the product area.

## Classify
Decide whether this is a bug or a question.

After:
## First Steps
1. Gather: read the ticket and note the product area.
2. Classify: decide whether this is a bug or a question.
```

## Languages

Step and skip section names are English by default. `~/.graphtale/languages.json`
adds other languages for every skill on the machine:

```json
{
  "languages": {
    "nl": { "steps": ["Werkwijze"], "skip": ["Voorbeelden", "Opmerkingen"] }
  }
}
```

A step heading matches when the section title starts with it; a skip heading
matches as a whole word anywhere in the title. Both are case-insensitive and
handle accented letters. An unreadable or malformed file is ignored with a Flow
warning, and English still applies. Graphtale only reads this file; the fix
prompt asks the AI tool to create or extend it when the user chooses that option.

## Fix prompt and repair plan

A partial or missing Flow carries a fix prompt. It states how Flow reads order and,
before the general options, one repair chosen from the skill's structure: rename one
heading, rewrite towards standard Markdown (numbered lists, checklists, Step/Phase
headings) or a Mermaid `flowchart TD`, or ask whether the skill has an order at all
(prose, mode and router skills). It names who owns the file (plugin copy, skills CLI
install, link, another copy with the same name), has the AI tool back up the skill
folder to `~/.graphtale/backups/` before any edit, and ends edits with a verifier:
file hashes, only the planned changes, Markdown/Mermaid structure (or legacy P/N as
a silent fallback), and a source line for every row and label. The plan reads steps
through the same scan as Flow.
The target structure is the [skill structure standard](skill-standard.md); see
[ADR 0012](adr/0012-adopt-agentskills-and-mermaid.md) and
[ADR 0013](adr/0013-fixture-and-docs-follow-agentskills.md). Ownership, backup, and
verifier safeguards remain as in [ADR 0011](adr/0011-repair-skills-to-a-standard.md).

## Source and relationship evidence

Every detected step has an instruction path and inclusive, one-based line range.
A resolved script/agent/document is stored separately as `resourcePath`. Markdown
resource links resolve relative to the instruction document. Existing P/N resource
paths resolve from the skill root. The selected fallback source is always retained.

Explicit edges carry source ranges. Entry/source connections are inferred and
marked as such; they do not claim that a linked document executes on invocation.
Unresolved relationships are omitted, with a partial diagnosis. Merely referring
to a schema, output template or another skill does not make it a runtime step;
those files remain available through Catalog where discovered.

High confidence means the recognized structure has supported relationships, not a
probability or a guarantee that every instruction in arbitrary prose was understood.
The inspector opens the exact instruction line and exposes a separate action
for resolved resources.

## Linked files outside the skill

Graphtale reads a linked file without a click only when it lies in the skill
folder, an open workspace folder, a known skills folder (workspace or home
`.cursor/skills`, `.claude/skills`, `.codex/skills`, `.agents/skills`, and the
folder of each discovered skill), or `~/.claude/agents` / `~/.codex/agents`.
Paths are compared after resolving symlinks. A link to any other place, such as
`~/.aws/credentials` or `../../notes.md`, or an `agent <name>` definition
that is a symlink to such a place, still appears in Catalog as a shared
file with its path, but its summary is not read. Selecting it previews the file
in the inspector with a notice that it is outside those folders, and **Open
file** works as before. A `workflow.md` or `operations.md` linked from outside
those folders is not used for Flow; the diagnosis warns instead.

## Verification

The four original defect fixtures live in `fixtures/parser-regressions` and are
included in normal fixture validation. These are original synthetic reproductions.
Additional tests cover section/fence boundaries, repeated numbering, choices,
explicit branches, cycles, disconnected relationships, missing files, read-only
behavior and instruction/resource attribution. Demo fan-outs now state their
arrows explicitly. The original `analyse-ticket-pn` fixture remains a partial-flow
regression: its indentation and ticket names do not justify drawn relationships.
