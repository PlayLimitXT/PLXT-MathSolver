<p align="center">
  <img src="assets/brand.svg" alt="PLXT MathSolver" width="320">
</p>

<h1 align="center">PLXT MathSolver</h1>

<p align="center"><strong>Offline structured math input with exact answers and verified derivations</strong><br>
Open <code>index.html</code> and start solving. No install, no build, no network.</p>

<p align="center">
  <a href="CHANGELOG.md"><img src="docs/badges/version.svg" alt="release v1.0.0"></a>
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

## Why it exists

PLXT MathSolver delivers **results, derivations, and evidence** together: every step comes with verifiable numerical or symbolic checks, numerical solutions are clearly labeled, machine search processes (bracketing, bisection, sampling) are shown, and it runs entirely offline and locally.

- **Fully offline**: All 42 runtime files (including 20 fonts) are bundled locally, with 81 files in the repository; zero external requests and zero runtime dependencies at runtime.
- **Structured input**: Formulas are clickable box trees (fractions, radicals, powers, matrices, systems of equations), not reliant on photo recognition or plain-text guessing.
- **Exactness first**: Large integers use BigInt to preserve all digits (e.g., the 158 digits of `100!`); radicals, π/e, principal values of complex numbers, and complex roots of polynomials remain in closed form.
- **Verifiable steps**: Every step of the 613 independent ground-truth problems comes with evidence; unverified steps: 0.
- **Bilingual Chinese-English + light/dark themes**: Interface text is fully translated between both languages; themes only change interface colors; branding remains fixed.

## Feature Overview

| Category | Coverage |
|---|---|
| Basics | Four arithmetic operations, decimal elimination, large integers, factorial/combination/permutation, base conversion |
| Algebra | Simplification, factorization, equations and systems of equations, inequality intervals, all roots of polynomials (including complex roots) |
| Advanced Mathematics | Limits (including 1^∞, one-sided, infinity), derivatives, indefinite/definite/improper integrals, series, basics of systems of differential equations |
| Exact Values | Radical normalization, logarithm base change, trigonometric/inverse trigonometric, Gamma, principal values of complex numbers, ζ(2) |
| Linear Algebra | Matrices (determinant/inverse/rank/transpose/eigenvalues), vectors (dot product/cross product/norm/angle) |
| Interface | Fixed keyboard, LaTeX source editing and preview, function graphs, solution steps, result reuse, copy |

## Quick Start

1. Download the release package and extract it.
2. Double-click **`index.html`** in the root directory (it runs fully under `file://`).
3. Use the bottom keyboard to enter `x^2 - 3*x - 4 = 0`, then click **Solve**.

You can also deploy to GitHub Pages: push this repository to `main`, then in Settings → Pages select **Deploy from a branch / root**. No build step required.

> First-use tips: Click `EN` in the top-right corner to switch languages, click `☾` to switch between light and dark themes; click **Solution Steps** to view derivations with evidence, and click **Function Graph** to view roots and intersections.

## More Interface Previews

| Solution Steps | Function Graph |
|---|---|
| <img src="docs/screenshots/steps.png" alt="Solution steps with evidence" width="100%"> | <img src="docs/screenshots/graph.png" alt="Function graph and intersections" width="100%"> |

| LaTeX Advanced Panel | Mobile (Light / Dark) |
|---|---|
| <img src="docs/screenshots/latex.png" alt="LaTeX source and live preview" width="100%"> | <img src="docs/screenshots/mobile-light.png" alt="Mobile light" width="46%"> <img src="docs/screenshots/mobile-dark.png" alt="Mobile dark" width="46%"> |

<p align="center"><img src="docs/screenshots/brand-lock.png" alt="Fixed brand: the same wordmark under light and dark themes" width="100%"></p>

<p align="center"><img src="docs/screenshots/self-test-scorecard.png" alt="613-item self-test scorecard" width="70%"></p>

## Input Examples

| Input | Result |
|---|---|
| `100!` | 158-digit exact integer (not scientific notation) |
| `x^3-1=0` | `{ -1/2 + sqrt(3)/2 i, -1/2 - sqrt(3)/2 i, 1 }` |
| `∫₀¹ log(x)dx` (definite integral 0→1) | `-1`, endpoint singularity handled with one-sided limits |
| `(-1)^(n+1)/n` (series 1→∞) | `log(2)`, accelerated with Euler transformation |
| `sin(x)=x/50` | All 31 real roots given |
| `[[1,2],[3,4]]` (inverse matrix) | `[[-2, 1], [3/2, -1/2]]` |

For the full capability boundaries and known limitations, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#known-limitations).

## Architecture and Testing

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): module layering, data flow, certificate model, security model, performance data.
- [docs/TESTING.md](docs/TESTING.md): construction and judging methods of the 613 independent ground-truth problems, rerun commands.
- [tests/README.md](tests/README.md): test directory description.

```bash
npm test              # Static audit: syntax, resource references, i18n entries, brand and version consistency (no browser required)
npm run test:truth    # 613 independent SymPy/mpmath ground-truth problems (requires Playwright + Chromium)
npm run test:e2e      # GUI end-to-end: typesetting, answer cards, steps, themes, and branding
npm run verify        # All of the above
```

Measured on the current release: **612 strictly passed + 1 valid parametric solution, 0 wrong computations, 0 capability gaps, 0 unverified steps, 0 dirty answers**; average 8.6 ms/problem, slowest 110 ms; plus 40 historical regressions and specialized scripts all passed.

## Repository Structure

```
PLXT-MathSolver/
├── index.html              Application entry point
├── assets/brand.svg        Fixed W3C SVG wordmark
├── css/                    Interface styles and formula box styles
├── js/                     Solving kernel, exact layer, models, rendering, editor, keyboard, plotting, LaTeX, i18n
├── vendor/                 math.js 3.29.1 / KaTeX 0.16.11 (bundled locally)
├── docs/                   Architecture, testing, screenshots, and local badges
├── tests/                  Static audit, ground-truth tables, judge, end-to-end
├── .github/                CI and Issue/PR templates
├── README.md / README.en.md
├── CHANGELOG.md / CONTRIBUTING.md / SECURITY.md / CODE_OF_CONDUCT.md
├── LICENSE                 Project code MIT
└── package.json            Zero runtime dependencies
```

## Third-Party Components and Licenses

| Component | Version | License | Full Text |
|---|---|---|---|
| math.js | 3.29.1 | Apache-2.0 | `LICENSES/mathjs-Apache-2.0.txt` |
| KaTeX (JS / CSS / fonts) | 0.16.11 | MIT | `LICENSES/katex-MIT.txt` |

The project's own code uses [MIT](LICENSE). All third-party files are bundled locally as-is without modification; the application makes no network requests at runtime.

## Contributing

Issues and PRs are welcome. Please first read [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md); for security-related issues, please report privately according to [SECURITY.md](SECURITY.md). When adding new mathematical capabilities, please also add independent ground-truth cases in `tests/oracle/gen_cases.py` and ensure the Chinese and English documentation are updated in sync.