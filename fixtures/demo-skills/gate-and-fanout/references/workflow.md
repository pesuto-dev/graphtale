# workflow.md — gate and fan-out

```mermaid
flowchart TD
  P["ingest — scripts/ingest.py"] --> N1["split — scripts/split.py"]
  N1 --> N2a["left — scripts/left.py"]
  N1 --> N2b["right — scripts/right.py"]
  N2a --> N3{"classify — this loop"}
  N2b --> N3
  N3 -->|"Bug | Change"| N4["inspect — agent inspector"]
  N3 -->|Question| N5["answer — this loop"]
  N4 --> N5
  N5 --> N6["check — scripts/check.py"]
  N6 --> N7["close — scripts/close.py"]
```
