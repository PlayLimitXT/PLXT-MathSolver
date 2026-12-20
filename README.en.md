<p align="center">
  <img src="assets/brand.svg" alt="PLXT MathSolver" width="320">
</p>

<h1 align="center">PLXT MathSolver</h1>

<p align="center"><strong>Offline structured math input with exact answers and verified derivations</strong><br>
Open <code>index.html</code> to begin. No installation, no build step. The offline solver needs no network;
the optional AI workspace accesses the network only on an explicit user request.</p>

<p align="center">
  <a href="CHANGELOG.md"><img src="docs/badges/version.svg" alt="release v2.0.0"></a>
  <a href="docs/TESTING.md"><img src="docs/badges/tests.svg" alt="613 tests passing"></a>
  <a href="LICENSE"><img src="docs/badges/license.svg" alt="MIT license"></a>
  <a href="docs/ARCHITECTURE.md"><img src="docs/badges/offline.svg" alt="offline"></a>
  <a href="README.md"><img src="docs/badges/i18n.svg" alt="zh-CN | en"></a>
  <a href="docs/ARCHITECTURE.md#accessibility"><img src="docs/badges/a11y.svg" alt="accessibility"></a>
  <a href="package.json"><img src="docs/badges/deps.svg" alt="0 runtime dependencies"></a>
</p>

<p align="center"><strong>English</strong> · <a href="README.md">简体中文 →</a> ·
<a href="docs/ARCHITECTURE.md">Architecture</a> · <a href="docs/TESTING.md">Testing</a> · <a href="CHANGELOG.md">Changelog</a></p>

---

<img src="docs/screenshots/desktop-light.png" alt="Light theme on desktop" width="49%">
<img src="docs/screenshots/desktop-dark.png" alt="Dark theme on desktop" width="49%">

## Features

- **Offline solver core**: all runtime files and fonts are bundled locally; solving makes no external requests and needs zero runtime dependencies.
- **Structured input**: formulas are clickable box trees (fractions, radicals, powers, matrices, systems), not photo recognition or text guessing.
- **Exactness first**: large integers retain every digit through BigInt; radicals, π/e, complex principal values and polynomial complex roots stay in closed form.
- **Verifiable steps**: every derivation step carries machine-checkable evidence; numerical solutions and complete root searches are explicitly labelled.
- **Optional AI workspace**: user-supplied Base URL, API Key, model and reasoning effort; OpenAI-compatible, Anthropic and Gemini streaming protocols; configuration stored only in this browser. The AI submits answers, draws charts, computes locally and asks clarifying questions through tools; answers reuse the native answer area and are typeset with KaTeX into a readable form (e.g. `(x,y,z) = (6√3/5, 12/5, 4√3/5)`), thinking and tool calls are collapsed by default, reasoning streams, and multi-turn conversations with session management are supported.
- **Bilingual and themed**: interface text is fully translated between Chinese and English; themes change only colours, and the brand mark remains fixed.

## Capabilities

| Category | Coverage |
|---|---|
| Basics | Four arithmetic operations, decimal elimination, large integers, factorial/combination/permutation, radix conversion |
| Algebra | Simplification, factorisation, equations and systems, inequality intervals, all polynomial roots including complex |
| Advanced mathematics | Limits (including 1^∞, one-sided, infinity), derivatives, indefinite/definite/improper integrals, series, basic differential equations |
| Exact values | Radical normalisation, logarithm base change, trigonometric and inverse trigonometric values, Gamma, complex principal values, ζ(2) |
| Linear algebra | Matrices (determinant/inverse/rank/transpose/eigenvalues), vectors (dot/cross product, norm, angle) |
| Interface | Fixed keypad, LaTeX source editing with preview, function graphs, solution steps, result reuse and copy |

## Quick start

1. Download and extract the release package.
2. Open **`index.html`** in the root directory (fully functional under `file://`).
3. Enter `x^2 - 3*x - 4 = 0` with the on-screen keypad and click **Solve**.

The repository can also be deployed to GitHub Pages: push to `main` and select **Deploy from a branch / root** in Settings → Pages. No build step is required.

> Use `EN` in the top-right corner to switch language and `☾` to switch theme. **Solution Steps** shows derivations with evidence; **Function Graph** shows roots and intersections.

## Interface previews

| Solution Steps | Function Graph |
|---|---|
| <img src="docs/screenshots/steps.png" alt="Solution steps with evidence" width="100%"> | <img src="docs/screenshots/graph.png" alt="Function graph with intersections" width="100%"> |

| LaTeX Panel | Mobile (Light / Dark) |
|---|---|
| <img src="docs/screenshots/latex.png" alt="LaTeX source and live preview" width="100%"> | <img src="docs/screenshots/mobile-light.png" alt="Mobile light" width="46%"> <img src="docs/screenshots/mobile-dark.png" alt="Mobile dark" width="46%"> |

<p align="center"><img src="docs/screenshots/brand-lock.png" alt="Fixed brand: the same wordmark in light and dark themes" width="100%"></p>

## Computation showcase

Real results from the solver on complex / advanced expressions (each input matches its answer; all drawn from the independent ground-truth set).

| Limit | Infinite series |
|---|---|
| <img src="docs/screenshots/advanced-limit.png" alt="Limit lim_{x→0} sin(x)/x → 1" width="100%"> | <img src="docs/screenshots/advanced-series.png" alt="Series 1/n² → π²/6" width="100%"> |

| Inverse matrix | Radical-coefficient system |
|---|---|
| <img src="docs/screenshots/advanced-matrix.png" alt="Inverse matrix" width="100%"> | <img src="docs/screenshots/advanced-radical.png" alt="Closed-form solution of a chained radical-coefficient system" width="100%"> |

| Big-integer factorial |
|---|
| <img src="docs/screenshots/advanced-bigint.png" alt="100! exact big integer" width="100%"> |

## AI workspace

| AI workspace (light) | AI workspace (dark) |
|---|---|
| <img src="docs/screenshots/ai-light.png" alt="AI answer, reasoning and chat" width="100%"> | <img src="docs/screenshots/ai-dark.png" alt="AI workspace in dark theme" width="100%"> |

<p align="center"><img src="docs/screenshots/ai-config.png" alt="AI configuration panel" width="100%"></p>

> Use `AI` in the top bar to switch to the AI workspace. On first use, open "AI Configuration",
> enter an endpoint, API Key and model, then save. After editing a formula, click "Ask AI":
> the answer is written into the native answer area and typeset with LaTeX (labels, radicals and
> fractions), thinking and tool calls are collapsed by default, and reasoning streams. Use the input
> box for follow-ups; after a formula change choose to append to the current session or start a new one.

## Input examples

| Input | Result |
|---|---|
| `100!` | 158-digit exact integer |
| `x^3-1=0` | `{ -1/2 + sqrt(3)/2 i, -1/2 - sqrt(3)/2 i, 1 }` |
| `∫₀¹ log(x)dx` (definite, 0→1) | `-1`, endpoint singularity handled by a one-sided limit |
| `(-1)^(n+1)/n` (series, 1→∞) | `log(2)`, accelerated by Euler transformation |
| `sin(x)=x/50` | all 31 real roots |
| `lim_{x→0} sin(x)/x` (limit) | `1` |
| `1/n^2` (sum n=1→∞) | `π²/6` |
| `−√3(x−2√3)=y=√3z; √3x−3y−√3z+6=0` (chained radical system) | `(x,y,z) = (6√3/5, 12/5, 4√3/5)`, closed-form radical solution |
| `[[1,2],[3,4]]` (inverse matrix) | `[[-2, 1], [3/2, -1/2]]` |

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#known-limitations) for the full capability boundary and known limitations.

## Architecture and testing

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): module layering, data flow, certificate model, security model and performance data.
- [docs/TESTING.md](docs/TESTING.md): construction and judging of the independent ground-truth problems, with rerun commands.
- [tests/README.md](tests/README.md): test directory description.

```bash
npm test              # static repository audit (no browser required)
npm run test:truth    # 613 independent SymPy/mpmath ground-truth problems (Playwright + Chromium)
npm run test:e2e      # GUI end-to-end tests
npm run test:ai       # AI workspace tests (mock streaming, no external requests)
npm run verify        # run all of the above
```

## Repository structure

```
PLXT-MathSolver/
├── index.html              Application entry point
├── assets/brand.svg        Fixed W3C SVG wordmark
├── css/                    Interface and formula-box styles
├── js/                     Solving kernel, exact layer, model, rendering, editor, keypad, plotting, LaTeX, i18n, AI integration
├── vendor/                 math.js 3.29.1 / KaTeX 0.16.11 (bundled locally)
├── docs/                   Architecture, testing, screenshots and local badges
├── tests/                  Static audit, truth table, judge, end-to-end tests
├── .github/                CI and Issue/PR templates
├── README.md / README.en.md
├── CHANGELOG.md / CONTRIBUTING.md / SECURITY.md / CODE_OF_CONDUCT.md
├── RELEASE_SUMMARY.md
├── LICENSE                 MIT project license
├── LICENSES/               Third-party license texts
└── package.json            Zero runtime dependencies
```

## Third-party components and licenses

| Component | Version | License | Full text |
|---|---|---|---|
| math.js | 3.29.1 | Apache-2.0 | `LICENSES/mathjs-Apache-2.0.txt` |
| KaTeX (JS / CSS / fonts) | 0.16.11 | MIT | `LICENSES/katex-MIT.txt` |

The project code is licensed under [MIT](LICENSE). Third-party files are bundled locally as-is; the application makes no network requests at runtime.

## Contributing

Issues and pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) first; report security issues privately as described in [SECURITY.md](SECURITY.md). When adding a mathematical capability, add an independent ground-truth case in `tests/oracle/gen_cases.py` and keep the Chinese and English documentation in sync.
