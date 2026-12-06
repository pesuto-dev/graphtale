# Preview sample review — 2026-09-06 (updated 2026-12-06)

Seven synthetic samples were reviewed against expectations written before
parser execution in `fixtures/release-samples/README.md`. They cover unfamiliar
content rather than additional ticket-specific workflows. No third-party source
or reuse terms are involved; repository Apache-2.0 terms apply.

Branching samples use standard Mermaid flowcharts; linear samples use numbered
lists or headings. Legacy P/N is not part of this release-sample story.

| Sample | Steps / relationships | Diagnosis | Source and Catalog result |
| --- | --- | --- | --- |
| numbered-review | 6 / 5 sequential | high | Exact instruction lines retained |
| prose-translator | 0 / 0 | none | Prose remains accessible in Catalog |
| linked-checklist | 3 / 2 sequential | high | operations.md lines 1, 3, 5 retained |
| asset-report | 3 / 2 sequential | high | Instruction and template/script targets stay separate; both assets in Catalog |
| explicit-routing | 4 / 4 fork-and-join | high | Mermaid flowchart; only the four stated arrows are drawn |
| mermaid-routing | 8 / 9 fan-out, join, conditional | high | Mermaid flowchart; parallel research/verify and question/otherwise routes |
| ambiguous-route | 2 / 0 | partial | Alternatives retained without an invented sequence |

No invented relationships or source-attribution errors were found in this sample.
No expected supported steps were missing. Source location assertions are parser
and host-boundary evidence; they do not replace the editor UI release checklist.
The sample supports a limited preview claim, not universal compatibility.
