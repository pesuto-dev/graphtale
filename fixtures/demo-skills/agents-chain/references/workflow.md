# workflow.md — agents chain

```mermaid
flowchart TD
  P["intake — this loop"] --> N1["plan — this loop"]
  N1 --> N3["draft — this loop"]
  N3 --> N6["review — agent reviewer"]
  N6 --> N7["ship — this loop"]
```
