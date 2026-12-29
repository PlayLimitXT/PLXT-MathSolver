# Release Summary / 发布说明

## v2.0.1 — 2026-12-29

BugFix release on top of v2.0.0. The offline solver and AI workspace interfaces are unchanged;
this release corrects AI answer rendering, documentation screenshots and implicit multiplication
serialization on LaTeX import. See [CHANGELOG.md](CHANGELOG.md) for the full fix list.

| Suite | Command | Result |
|---|---|---|
| Static audit | `npm test` | AUDIT_OK |
| Independent oracle | `npm run test:truth` | 612 strict pass + 1 parametric, 0 wrong, 0 gap |
| GUI end-to-end | `npm run test:e2e` | 13/13 pass |
| AI workspace | `npm run test:ai` | 93/93 pass, 0 page errors, 0 external requests |

## v2.0.0 — 2026-12-20

Current release of PLXT MathSolver. This release adds an optional AI workspace alongside
the offline solver. See [CHANGELOG.md](CHANGELOG.md) for the change history and
[docs/TESTING.md](docs/TESTING.md) for the verification method.

### AI workspace

The AI workspace is inactive until the user switches to it and sends a request. Endpoint,
API Key, model and reasoning effort are configured by the user and stored only in this
browser's localStorage. Three streaming protocols are supported: OpenAI-compatible chat
completions, Anthropic messages and Google Gemini. The AI drives four tools — `show_answer`
(writes the answer into the native answer area), `compute` (local mathjs evaluation),
`draw_chart` (built-in graph panel) and `ask_user` (clarifying question). Thinking and tool
calls are shown in a collapsed panel, reasoning streams into a derivation panel, and
follow-up questions form a multi-turn conversation with saved sessions. A disclaimer notes
that AI output may be incorrect.

### Verification at release

| Suite | Command | Result |
|---|---|---|
| Static audit | `npm test` | AUDIT_OK |
| Independent oracle | `npm run test:truth` | 612 strict pass + 1 parametric, 0 wrong, 0 gap |
| GUI end-to-end | `npm run test:e2e` | 13/13 pass |
| AI workspace | `npm run test:ai` | 93/93 pass, 0 page errors, 0 external requests |

## v1.1.1 — 2026-12-17

See [CHANGELOG.md](CHANGELOG.md) for the change history.

### Deliverable

A single static folder. Open `index.html` directly under `file://`; there is no build step,
no server and no network traffic. All third-party code and fonts are bundled locally and
shipped unchanged with their licences under `LICENSES/`.

### Verification at release

| Suite | Command | Result |
|---|---|---|
| Static audit | `npm test` | AUDIT_OK |
| Independent oracle | `npm run test:truth` | 612 strict pass + 1 parametric, 0 wrong, 0 gap |
| GUI end-to-end | `npm run test:e2e` | 13/13 pass, 0 page errors, 0 external requests |

Measured on the 613 oracle cases: 8.6 ms mean, 110 ms worst case, no case above 220 ms.

### Scope

Arithmetic, algebra, equations and systems, inequalities, calculus, series, linear algebra,
complex numbers, exact constants and radix conversion. The complete boundary and known
limitations are documented in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

### License

Project code is MIT ([LICENSE](LICENSE)). Bundled math.js 3.29.1 is Apache-2.0 and
KaTeX 0.16.11 is MIT; full texts are in `LICENSES/`.
