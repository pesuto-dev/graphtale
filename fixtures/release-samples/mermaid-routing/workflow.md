# Workflow

```mermaid
flowchart TD
  P["Intake"] --> N1["Split"]
  N1 --> N2a["Research"]
  N1 --> N2b["Verify"]
  N2a --> N3["Combine"]
  N2b --> N3
  N3 -->|if the request is a question| N4["Explain"]
  N3 -->|otherwise| N5["Investigate"]
  N4 --> N6["Return"]
  N5 --> N6
```
