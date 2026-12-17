# Changelog

All notable changes to this project are documented here. This project follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html) and [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [1.1.1] - 2026-12-17

Maintenance release. The following optimisations and corrections are consolidated here;
the public interface and the verified kernel contract are unchanged.

### Performance

- Polynomial coefficients are extracted by a direct AST walk with integer convolution
  rather than repeated symbolic differentiation. Degree-20 factored polynomials and
  long sums are evaluated within milliseconds instead of blocking the main thread.
- Oversized expression trees are routed through guarded derivative and simplification
  helpers with explicit complexity budgets, bounding symbolic work on large inputs.
- Formula measurement is batched before font sizes are written, avoiding repeated layout
  flushes; solve results are cached by signature and non-urgent work is deferred where
  the host provides `requestIdleCallback`.

### Fixed

- Polynomial normal form: `x+x → 2*x`, `(x+1)^2 → x^2+2*x+1`, `(x+2)*(x-3) → x^2-x-6`,
  `(x^2-1)/(x-1) → x+1`, `(2*x+4)/2 → x+2`, `x/2+x/3 → 5/6*x`.
- Multivariate polynomials expand and collect like terms, e.g.
  `(x+y)^2-(x-y)^2 → 4*x*y`.
- Nested radicals reduce to closed form: `sqrt((5-sqrt(21))/2) → (sqrt(7)-sqrt(3))/2`,
  `sqrt(32/5-(12/(2*sqrt(6)))^2) → sqrt(10)/5`, `sqrt(7+4*sqrt(3)) → 2+sqrt(3)`.
- Rationalised denominators are reduced: `12/(2*sqrt(6)) → sqrt(6)`,
  `1/(2+sqrt(3)) → 2-sqrt(3)`, `5/(2*sqrt(5)) → sqrt(5)/2`.
- Powers of surd sums expand: `((sqrt(7)-sqrt(3))/2)^2 → (5-sqrt(21))/2`,
  `(sqrt(2)+sqrt(3))^2 → 5+2*sqrt(6)`.
- Linear systems with radical coefficients and chained equalities solve exactly;
  `-sqrt(3)(x-2sqrt(3))=y=sqrt(3)z` together with `sqrt(3)x-3y-sqrt(3)z+6=0` yields
  `x=6sqrt(3)/5, y=12/5, z=4sqrt(3)/5`.
- Compound trigonometric equations that are a function of a single trig atom are solved
  with their periodic solution set, including tangential roots such as `|sin x| = 1`.
- Non-integer factorials and Gamma arguments evaluate numerically (`0.4! → 0.8872638175`);
  half-integer arguments retain exact `sqrt(pi)` forms and poles report Undefined.
- Factorial ratios and large-integer cancellation are exact: `1000000!/999999! → 1000000`,
  `100!+1-100! → 1`.
- Logarithmic and exponential inverses are folded: `log(2)+log(5) → log(10)`,
  `e^(ln 5) → 5`.
- Undefined inputs `0^(-1)` and `factorial(-1)` report Undefined rather than echoing the
  input; a null-dereference in the BigInt rational path on `0^(-1)` was removed.
- The bullet `•` and dot `⋅` multiplication signs are normalised at input, so `2•3 → 6`.
- Exact factorials accept arguments up to 5000 (`5000!` retains all 16 326 digits).
- Trigonometric product integrals were added: `sin(x)cos(x) → sin(x)^2/2`, `cos^2(x)`,
  `sin(2x)` and `cos(2x)`.
- The repository audit now includes the previously missing third-party licence texts and
  `RELEASE_SUMMARY.md`; duplicate `color-scheme` and `description` meta tags were removed.

### Changed

- The Solve button is the sole compute trigger. Editing retires the previous result
  instead of recomputing in the background; the LaTeX preview remains live.
- CI triggers on both `main` and `master`; the GUI suite uses real assertions and a
  non-zero exit status on failure.
- Version unified to 1.1.1 across the manifest, page meta and version badge.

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
  static repository audit, local badges and application screenshots.

### Fixed

Twelve defects found by the initial self-test, repaired and re-verified:

1. Root scan truncated at 16 results (`sin(x)=x/50`).
2. Polynomial equations reported only real roots (`x^3-1=0`, `x^4-1=0`, `x^5-x-1=0`).
3. Empty solution sets emitted an unverified certificate.
4. Alternating series were misclassified as divergent (`∑(-1)^(n+1)/n`).
5. `∫₀¹ log(x)dx` returned `0` instead of `-1` (endpoint singularity).
6. Fundamental-theorem certificates failed at singular endpoints; quadrature lacked extrapolation.
7. Restricted-domain special integrals failed to match (`sqrt(1-x^2)`, `x/sqrt(1-x^2)`).
8. Fractional powers and redundant GUI parentheses bypassed integration rules.
9. `zeta(2)` / `sum(1/n^2)` were echoed; `gamma(0)` was not reported as undefined.
10. `100!` degraded to a float and rendered as truncated scientific notation.
11. Exact constants and complex powers were not folded (`sin(pi/2)+cos(0)`, `(-2+2i)^2`).
12. Several definite integrals lacked closed forms.

### Hardened

- Removed `maximum-scale=1` for zoom accessibility; added `light dark` colour scheme,
  theme-colour metadata, SVG favicon, `noscript` fallback and ARIA live regions.
- Consistent HTML escaping on every translation string written into `innerHTML`.
- KaTeX rendering uses `trust: false`, expansion and size limits, and output guards.
- Every derivation step carries evidence; machine-only methods stay hidden in the UI.

### Verified

- 613 oracle cases: 612 strict passes + 1 legitimate parametric solution; 0 wrong, 0 gaps.
- 0 unverified steps, 0 evidence-less steps, 0 dirty answers, 0 page errors, 0 external requests.
- Mean 8.6 ms per case, worst 110 ms.

[1.1.1]: https://github.com/PlayLimitXT/PLXT-MathSolver/releases/tag/v1.1.1
[1.0.0]: https://github.com/PlayLimitXT/PLXT-MathSolver/releases/tag/v1.0.0
