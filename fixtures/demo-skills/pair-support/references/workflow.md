# workflow.md — pair support

```mermaid
flowchart TD
  P["ingest — scripts/ingest.py"] --> N1["gather — scripts/gather.py"]
  N1 --> N5["compose — this loop"]
  N5 --> N5v["review — agent report-reviewer"]
  N5v --> N6["check — scripts/check.py"]
  N6 --> N7["write — scripts/write_report.py"]
```

## Compose

Build the draft. `schemas/report.schema.json` is the shape.
