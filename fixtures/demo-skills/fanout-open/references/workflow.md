# workflow.md — open fan-out

```mermaid
flowchart TD
  P["ingest — scripts/ingest.py"] --> N1["split — scripts/split.py"]
  N1 --> N2a["alpha — scripts/alpha.py"]
  N1 --> N2b["bravo — scripts/bravo.py"]
  N1 --> N2c["charlie — scripts/charlie.py"]
```
