# workflow.md — long Mermaid script chain

```mermaid
flowchart TD
  P["ingest — scripts/ingest.py"] --> N1["parse — scripts/parse.py"]
  N1 --> N3["normalize — scripts/normalize.py"]
  N3 --> N6["enrich — scripts/enrich.py"]
  N6 --> N7["score — scripts/score.py"]
  N7 --> N8["pack — scripts/pack.py"]
  N8 --> N9["ship — scripts/ship.py"]
  N9 --> N10["done — scripts/done.py"]
```
