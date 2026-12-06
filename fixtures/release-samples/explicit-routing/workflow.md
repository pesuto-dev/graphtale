# Workflow

```mermaid
flowchart TD
  N1["Inspect request"] -->|question| N2["Explain answer"]
  N1 -->|change| N3["Investigate change"]
  N2 --> N4["Return findings"]
  N3 --> N4
```
