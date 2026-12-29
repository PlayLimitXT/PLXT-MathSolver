# Changelog

All notable changes to this project are documented here. This project follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html) and [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [2.0.1] - 2026-12-29

BugFix release. The 2.0.0 feature set and verified kernel contract are unchanged; this
release corrects answer display, documentation screenshots and expression serialization.

### Fixed

- The answer area now presents the model's human-readable result instead of the raw machine
  expression. `show_answer` accepts a `display` LaTeX string that is typeset with KaTeX; when it
  is omitted, a formatted `note` (an equation or Unicode radical) is rendered instead, and a
  plain expression still falls back to verbatim text. Structured answers such as
  `(x,y,z) = (6√3/5, 12/5, 4√3/5)` therefore appear with labels and real radicals rather than
  `[6*sqrt(3)/5, 12/5, 4*sqrt(3)/5]`. Nothing is reparsed into the solver's box tree and the
  output stays escaped with `trust: false`.
- Implicit multiplication from LaTeX import and structured box rows is now serialized with explicit
  `*`. Previously a box row `[frac(3,2), sym(x)]` became `(3)/(2)x`, which math.js parsed as `3/(2*x)`,
  and adjacent symbols `y`, `z` became a single symbol `yz`; a chained radical-coefficient nonlinear
  system such as `3/2 x = 2 ; √3/2 x + √3 yz = 0 ; 2x + 4y − 4yz = 2` therefore solved incorrectly.
  The system now returns `x = 4/3, y = −5/6, z = 4/5`, with e2e regression checks on the imported
  expression and its residual.
- Documentation screenshots were re-recorded so every input matches its displayed answer; the AI
  workspace shots now use the chained radical-coefficient system that actually produces the shown
  solution. The mobile dark screenshot is a genuine dark-theme solver view again, the limit shot
  shows the explicit `lim_{x→0}` notation, and new screenshots demonstrate limits, infinite series,
  inverse matrices, chained radical systems and exact big-integer factorials in both READMEs.

### Verification

- 613 oracle cases: 612 strict passes + 1 legitimate parametric solution; 0 wrong, 0 gaps.
- 13 GUI end-to-end cases (including LaTeX implicit-multiplication regressions), 93 AI workspace checks.
- 0 page errors, 0 external requests; static audit AUDIT_OK.

## [2.0.0] - 2026-12-20

### Added

- Optional AI workspace, activated from the top bar. The offline solver remains the default
  and no network request occurs until the user sends a request in AI mode.
- User-supplied configuration for Base URL, API Key, model and reasoning effort, persisted in
  browser localStorage. The configuration panel is collapsed by default.
- Three streaming transport adapters: OpenAI-compatible chat completions, Anthropic messages
  and Google Gemini. A single normalised event stream drives the UI for all three.
- Four model tools: `show_answer` writes the final answer into the native answer area;
  `compute` evaluates an expression with the local mathjs engine; `draw_chart` renders one or
  two functions in the built-in graph panel; `ask_user` presents a clarifying question and
  returns the reply to the model.
- Streaming derivation panel, a collapsed thinking-and-tool-call panel, and a multi-turn chat
  with follow-up input. Re-processing a changed expression offers append-to-session or new-session.
- Conversation history with save, switch and delete operations in localStorage.
- A visible disclaimer that AI output may be incorrect.
- Bilingual interface strings for every AI control and state, following the existing i18n layout.
- `npm run test:ai`: 83 deterministic checks covering mode switching, configuration persistence,
  all three request shapes, per-protocol stream parsing, the tool loop, answer rendering, session
  management, localised option labels, top-bar width, rich-text rendering, incremental streaming,
  non-streaming fallback, per-turn layout, combos, LaTeX delimiters, verbatim answers and the
  disclaimer, with mocked responses and no external requests.

### Fixed

- Narrow-screen top bar no longer overflows: the SVG wordmark and a compact brand name are
  retained, the keyboard caption is hidden below 600 px, and spacing is tightened.
- The "Advanced LaTeX" panel is restored when returning from AI mode to the solver; it is no
  longer left hidden by the mode transition.
- Provider and reasoning-effort option labels are regenerated on language change, so they
  follow the selected locale instead of staying in the language active at first load.
- Thinking tokens are accumulated into a single logical trace block instead of creating one
  entry per token; tool calls and results remain discrete entries.
- AI prose is rendered as Markdown with locally bundled KaTeX for inline and display math, in
  both the derivation panel and chat history; model HTML is escaped and no script is executed.
- The AI chart canvas has an explicit themed size and background, removing the empty white strip
  that appeared in dark mode when no chart was drawn.
- Model ids are no longer hardcoded: they are fetched from the provider's models endpoint on
  demand, or entered manually; the field stays free-text.
- Finishing without a `show_answer` tool call no longer leaves the UI on "Working"; a clear
  no-answer note is shown and the progress state is always cleared.
- Only the complete LaTeX of the editor expression is sent to the model, preserving fractions,
  radicals and exponents exactly as typed; no separate plain-text form is included.
- The on-screen keypad is restored on every mode switch and cannot be left unrecallable.
- An `ask_user` reply can now be submitted while the request is open; the send box stays enabled
  and the reply resolves the tool call instead of being dropped.
- A Stop control aborts the request and immediately returns the UI to idle, even when the
  provider ignores the abort signal; stale events from a stopped run are ignored.

### Conversation layout and streaming

- The AI workspace is now a single chronological conversation. Each assistant turn owns its
  thinking and tool calls (collapsed, in time order) together with its rendered answer, so a
  later turn no longer overwrites the previous one in a fixed panel.
- Streaming appends text token by token to a text node and renders Markdown/KaTeX only once at
  completion, so long answers appear incrementally instead of dumping at once. Providers that
  ignore `stream:true` fall back to parsing a plain JSON response.
- The default prompt now requires `show_answer` as the final action and forbids concluding in
  prose alone; the tool loop stops after the answer is submitted and detects repeated calls,
  preventing runaway or looping tool sequences.
- The model and reasoning-effort controls use positioned option lists anchored to their inputs;
  clicking an option fills the value reliably. Effort is free text, accepting model-specific
  levels beyond the suggested set.
- The brand wordmark and the full "PLXT MathSolver" label are shown at every width, including
  narrow screens, without truncation or overflow; long AI output is bounded to the result column.
- The rich-text renderer handles LaTeX's own `\[...\]` display and `\(...\)` inline delimiters in
  addition to `$$...$$` and `$...$`, so model output using either convention typesets fully.
- The answer area shows the `show_answer` tool string verbatim as text, without reparsing it into
  the solver's box tree or mis-typesetting mathjs syntax; it is labelled "AI generated" instead of
  "verified".
- When a model finishes in prose without calling `show_answer`, the tool loop issues a bounded
  reminder to submit the answer, so a final result is not silently dropped.
- Thinking and tool events are interleaved in strict chronological order; reasoning that follows
  a tool call is no longer moved ahead of it.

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

[2.0.1]: https://github.com/PlayLimitXT/PLXT-MathSolver/releases/tag/v2.0.1
[2.0.0]: https://github.com/PlayLimitXT/PLXT-MathSolver/releases/tag/v2.0.0
[1.1.1]: https://github.com/PlayLimitXT/PLXT-MathSolver/releases/tag/v1.1.1
[1.0.0]: https://github.com/PlayLimitXT/PLXT-MathSolver/releases/tag/v1.0.0
