# tests/

| File | Purpose | Requires |
|---|---|---|
| `static-audit.js` | Dependency-free repository audit (CI entry point) | Node ≥18 |
| `truth-table.json` | 613 cases with independent SymPy/mpmath oracles | — |
| `oracle/gen_cases.py` | Regenerates the truth table (seed 20261127) | Python ≥3.10, SymPy, mpmath |
| `run.js` | Executes every case inside the real page | Node, Playwright, Chromium |
| `judge.py` | Compares answers against oracles | Python ≥3.10 |
| `e2e.js` | 13 GUI states: layout, answer card, steps, theme, brand | Node, Playwright, Chromium |
| `ai.js` | 93 AI workspace checks: config, protocols, stream parsing, tools, sessions, UI regressions | Node, Playwright, Chromium |
| `.cache/` | Generated run artefacts (gitignored) | — |

Quick start:

```bash
cd ..
npm test
npm run verify
```

Set `PLXT_CHROME=/path/to/chromium` if Chromium is not at the default location, or
`PLXT_URL=http://localhost:8000/` when testing through a local server. The app itself
needs none of this: it is a static page with zero runtime dependencies.
