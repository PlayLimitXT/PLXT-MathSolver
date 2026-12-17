# Release Summary / 发布说明

## v1.1.1 — 2026-12-17

Current release of PLXT MathSolver. See [CHANGELOG.md](CHANGELOG.md) for the change
history and [docs/TESTING.md](docs/TESTING.md) for the verification method.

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
