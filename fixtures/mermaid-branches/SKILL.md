---
name: mermaid-branches
description: Branching Mermaid flowchart fixture. Use when testing high-confidence Flow from a decision diamond that merges.
---

# Mermaid branches

A small skill whose runtime order lives in a Mermaid flowchart.

```mermaid
flowchart TD
  S1["Read the change"] --> S2{"Ready to ship?"}
  S2 -->|yes| S3["Run scripts/check.sh"]
  S2 -->|no| S4["Fix remaining issues"]
  S3 --> S5["Tag the release"]
  S4 --> S5
```

## Ready lane

1. Run scripts/check.sh.
2. Tag the release.

## Fix lane

1. Fix remaining issues.
2. Tag the release.
