# workflow.md — gate skip

```mermaid
flowchart TD
  P["preflight — scripts/context.py"] --> N1["resolve — scripts/resolve.py"]
  N1 --> N3{"classify — this loop"}
  N3 -->|"Bug | Change"| N4["inspect — agent inspector"]
  N3 -->|Question| N5["answer — this loop"]
  N4 --> N5
  N5 --> N6["check — scripts/check.py"]
  N6 --> N7["close — scripts/close.py"]
```
