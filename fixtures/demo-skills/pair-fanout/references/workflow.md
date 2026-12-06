# workflow.md — pair fan-out

```mermaid
flowchart TD
  P["ingest — scripts/ingest.py"] --> N1["split — scripts/split.py"]
  N1 --> N2a["left — scripts/left.py"]
  N1 --> N2b["right — scripts/right.py"]
  N2a --> N3["merge — scripts/merge.py"]
  N2b --> N3
  N3 --> N4["pack — scripts/pack.py"]
```
