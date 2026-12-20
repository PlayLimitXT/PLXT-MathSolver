# Testing / 测试

The release is verified against an **independent oracle**: SymPy 1.14 and mpmath at 50
decimal digits compute every expected value in Python. No expected answer is produced by
the shipped JavaScript kernel.

## Commands / 命令

```bash
npm test              # static repository audit, no browser required (runs in CI)
npm run test:truth    # 613 oracle cases in Chromium via Playwright
npm run test:e2e      # GUI end-to-end states
npm run test:ai       # AI workspace: mock streaming, tools, persistence (no network)
npm run verify        # run all four
```

Browser suites need `npm install` (Playwright) and a Chromium binary. Set `PLXT_CHROME`
to override the executable path; `PLXT_URL` can point at a local server instead of
`file://`. Results are written to `tests/.cache/truth-run.json` (gitignored).

The AI suite replaces `fetch` with deterministic SSE responses. It verifies mode switching,
configuration persistence in localStorage, the three provider request shapes, per-protocol
stream parsing, the full tool loop (including `show_answer` writing into the answer area),
rendered-answer rendering (`display` LaTeX and formatted `note` typeset with KaTeX, verbatim
fallback, and display precedence over the plain expression), session management and the
disclaimer. It makes no external request and needs no API key.
CI runs the static audit on every push and the browser suites in a separate job.

## Truth table / 真值表

`tests/truth-table.json` contains 613 cases in 15 groups:

| Group | Cases | Judgement method |
|---|---|---|
| float / bigint / radicals / logs | 69 | complex numeric distance |
| complex principal values | 30 | complex numeric distance |
| Gamma / factorial / constants | 25 | complex numeric distance |
| trig / inverse trig / degrees | 50 | complex numeric distance |
| limits (incl. 1^∞, one-sided, DNE) | 24 | SymPy limit |
| derivatives | 26 | 8-point sampling of the returned derivative |
| indefinite integrals | 18 | 8-point sampling of `dF/dx` |
| definite / improper integrals | 27 | `mpmath.quad` (50 dps) |
| series | 12 | SymPy `Sum.doit()` or divergence |
| equations / polynomial roots | 39 | independent scan + `nroots`, back-substitution residual |
| inequalities | 22 | ~135 sampled truth predicates per case |
| systems | 16 | best-group back-substitution residual |
| matrices / vectors / radix | 26 | exact structural comparison |
| unsafe / undefined inputs | 17 | must be rejected, never echoed |
| seeded adversarial sweep | 212 | same judges as above, generated with a fixed seed |

Judgement is deliberately stronger than string equality: complex residuals, derivative
sampling, antiderivative differentiation, interval membership predicates, root residuals
and decimal companions are all checked. Extremely near interval endpoints are skipped to
avoid floating-point boundary artefacts.

## Current result / 当前结果

```
TOTAL 613  OK 612  PARAMETRIC 1  WRONG 0  GAP 0
unverified steps 0 | evidence-less steps 0 | dirty answers 0
mean 8.6 ms | worst 110 ms | slow (>220 ms) 0
```

The single `PARAMETRIC` case is `a=b=c → a = t1, b = t1, c = t1`, a legitimate
one-parameter solution family rather than a failure.

## CI / 持续集成

[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) runs `npm test` on every push
and pull request. It is dependency-light and deterministic: syntax checks, asset
references, i18n key parity, DOM id references, brand/version consistency and README
image links. Browser suites are opt-in locally so CI never downloads a browser.

## Adding cases / 新增用例

Edit `tests/oracle/gen_cases.py`, regenerate `tests/truth-table.json`, then run
`npm run test:truth`. Never derive an expected value from `PLXT.solver`; use SymPy or
mpmath. Cases that fail should first be triaged as either a **kernel defect** (fix the
kernel), an **oracle limitation** (improve the independent oracle) or a **judgement bug**
(fix `tests/judge.py`).
