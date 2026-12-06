# workflow.md — wide fan-out

```mermaid
flowchart TD
  P["ingest — scripts/ingest.py"] --> N1["split — scripts/split.py"]
  N1 --> N2a["alpha — scripts/alpha.py"]
  N1 --> N2b["bravo — scripts/bravo.py"]
  N1 --> N2c["charlie — scripts/charlie.py"]
  N1 --> N2d["delta — scripts/delta.py"]
  N1 --> N2e["echo — scripts/echo.py"]
  N2a --> N3["merge — scripts/merge.py"]
  N2b --> N3
  N2c --> N3
  N2d --> N3
  N2e --> N3
  N3 --> N4["pack — scripts/pack.py"]
```
