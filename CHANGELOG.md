# Changelog

All notable changes to this project are documented here. This project follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html) and [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [1.0.0] - 2026-11-27

First production-ready release.

### Added

- Offline single-page application: open `index.html` directly, no build step and no network access.
- Structured box-tree formula editor with a fixed keypad, LaTeX source editing, graphing,
  solution steps, result reuse and copy-to-clipboard.
- Certified solving kernel covering arithmetic, algebra, calculus, series, linear algebra,
  complex arithmetic, exact constants, radix conversion and undefined-input guards.
- Exact layer: BigInt arithmetic, complex principal values, inverse-trig reduction,
  closed-form improper integrals, Euler ζ(2), exact factorials and a decimal companion.
- Complete bilingual UI (zh-CN / en) and light/dark themes with a fixed, non-customisable brand.
- Independent verification suite: 613 SymPy/mpmath oracle cases, GUI end-to-end checks,
  static repository audit, local badges and real application screenshots.

### Fixed

Twelve real defects found by the 613-case self-test, all repaired and re-verified:

1. Root scan truncated at 16 results (`sin(x)=x/50` lost 15 positive roots).
2. Polynomial equations reported only real roots (`x^3-1=0`, `x^4-1=0`, `x^5-x-1=0`).
3. Empty solution sets emitted an unverified certificate.
4. Alternating series were misclassified as divergent (`∑(-1)^(n+1)/n`).
5. `∫₀¹ log(x)dx` returned `0` instead of `-1` (endpoint singularity).
6. FTC certificates failed at singular endpoints; numerical quadrature lacked extrapolation.
7. Restricted-domain special integrals failed to match (`sqrt(1-x^2)`, `x/sqrt(1-x^2)`).
8. Fractional powers and redundant GUI parentheses bypassed integration rules.
9. `zeta(2)` / `sum(1/n^2)` were echoed back; `gamma(0)` was not reported as undefined.
10. `100!` degraded to a float and the UI rendered a truncated scientific-notation value.
11. Exact constants and complex powers were not folded (`sin(pi/2)+cos(0)`, `(-2+2i)^2`).
12. Missing closed forms for several definite integrals.

### Hardened

- Removed `maximum-scale=1` for zoom accessibility; added `light dark` colour scheme,
  theme-colour metadata, SVG favicon, `noscript` fallback and ARIA live regions.
- Consistent HTML escaping on every translation string written into `innerHTML`.
- KaTeX rendering explicitly uses `trust: false`, expansion/size limits and output guards.
- Every derivation step now carries evidence; machine-only methods stay hidden in the UI.

### Verified

- 613/613: 612 strict passes + 1 legitimate parametric solution; 0 wrong, 0 gaps.
- 0 unverified steps, 0 evidence-less steps, 0 dirty answers, 0 page errors, 0 external requests.
- 40 historical regression and package-specific suites: all pass.
- Mean 8.6 ms per case, worst 110 ms; 42 runtime files / 20 fonts across 81 repository files, hash-identical to source.

[1.0.0]: https://github.com/your-org/PLXT-MathSolver/releases/tag/v1.0.0
