# Compact visual baseline

Regression screenshot for Compact Flow using the public Mermaid preview fixture
(`fixtures/mermaid-branches`). Not a marketplace listing asset.

Legacy P/N layout regression stays in unit tests and
`fixtures/analyse-ticket-pn` / `fixtures/parser-regressions/pn-cooking` — those
are silent-fallback goldens, not the Compact product sample.

Regenerate with:

```bash
npm run screenshots
```

Opens `/preview.html?view=flow&compact=1` for `fixtures/mermaid-branches`.
Writes `mermaid-branches-compact.png` here.
