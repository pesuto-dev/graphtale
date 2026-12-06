# workflow.md — support + handoff

```mermaid
flowchart TD
  P["ingest — scripts/ingest.py"] --> N1["gather — scripts/gather.py"]
  N1 --> N5["compose — this loop"]
  N5 --> N5v["review — agent report-reviewer"]
  N5v --> N6["check — scripts/check.py"]
  N6 --> N7["write — scripts/write_report.py"]
```

## Compose

Build the ReportDraft. `schemas/report.schema.json` is the shape;
`references/output-template.md` says what each slot means.
