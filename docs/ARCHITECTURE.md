# Architecture / 架构

PLXT MathSolver is a static, single-page application. There is no server, no build step,
no bundler and no runtime dependency. The repository root is the deployable artifact.

## Layers / 分层

```
index.html
  ├── vendor/mathjs/math.min.js   3.29.1  (parsing, numeric evaluation, derivatives)
  ├── vendor/katex/*              0.16.11 (typesetting of individual leaves)
  ├── js/model.js                 box-tree <-> expression string, string -> row
  ├── js/render.js                box-tree -> DOM (fractions, radicals, hooks, bars)
  ├── js/editor.js               caret, structured editing, backspace semantics
  ├── js/keypad.js               key groups, long-press alternates, matrix picker
  ├── js/latex.js                LaTeX <-> box tree, validated preview
  ├── js/i18n.js                 166 zh / 166 en keys, rule and check names
  ├── js/solver.js               certified kernel: topics, roots, limits, integrals…
  ├── js/exact.js                BigInt, complex, closed forms, radix, decimal companion
  ├── js/augment.js              extra derivations, machine-step filtering
  ├── js/plot.js                 canvas graphing, zoom, roots, intersections
  └── js/app.js                  state, intents, rendering, events, theme, clipboard
```

Load order matters: the kernel exposes `PLXT.solver`, `exact.js` wraps it with pre-solve
closed forms, `augment.js` wraps `solve()` again to enrich (never change) the answer.

## Data flow / 数据流

1. The editor maintains a **box tree** (`model.js`): every fraction, radical, power,
   matrix and hole is a node, not a string.
2. `rowToExpr()` serialises the tree into a math.js expression. `app.js` chooses an
   intent (solve / simplify / derivative / integral / matrix / …) and calls
   `PLXT.solver.solve({ op, expr, params })`.
3. `solver.js` normalises free variables to `x/y/z`, dispatches to a topic, and returns
   `{ ok, topic, answer, methods, graph, summary, notes, detail, decimal }`.
4. `result()` converts answer strings to display form and attaches a decimal companion
   from `exact.js`. Machine-only methods (bracket scans, bisection, sampling plans) are
   flagged `machine: true` and filtered out of the visible step list by `app.js`.
5. `model.stringToRow()` + `render.formula()` turn the answer into typeset DOM. Long
   answers are scaled to fit; fraction bars are measured against their widest operand.
6. Graph data drives `plot.js`; steps drive the expandable evidence viewer.

## Certificate model / 证书模型

Every visible derivation step carries a `payload` with `verified`, `check`, `evidence[]`
and often `numeric`. Evidence is language-neutral (`{0}` placeholders, `@RULE` and
`#CHECK` ids) and localised at render time. A step with no genuine derivation is not
shown at all — the UI never pads a trivial expression with fake steps. Numerical answers
are labelled `numerical`; complete global root searches are labelled `complete`.

## Exactness strategy / 精确策略

- `exactArithmetic()` evaluates pure arithmetic with BigInt rationals (`0.1+0.2 → 3/10`).
- Factorials use BigInt (`100!` keeps all 158 digits); long integer literals bypass JS
  `Number` in the renderer.
- `complexExact()` handles principal branches (`ln(-1) → i*pi`, `i^i → exp(-pi/2)`).
- `polyAllRoots()` (Durand–Kerner) returns the full root set including complex roots,
  each back-substituted in the complex plane before display.
- Limits use Aitken acceleration plus guarded one-sided sampling; improper integrals take
  one-sided limits of the antiderivative at singular endpoints.
- Alternating series use a Leibniz test and Euler transformation; p-series use an
  integral tail estimate.

## Security model / 安全模型

See [SECURITY.md](../SECURITY.md). In short: no `eval`, no remote resources, all dynamic
HTML escaped, KaTeX with `trust: false`, length-limited LaTeX with output guards, a
script-free SVG brand, and only one `localStorage` key for the theme.

<a id="accessibility"></a>
<a id="可访问性"></a>
## Accessibility / 可访问性

- Zoom is not disabled (`maximum-scale` removed); `viewport-fit=cover` supports notches.
- `lang` is updated with the UI language; controls have `aria-label` / `aria-expanded` /
  `aria-pressed`; the keypad is a real toolbar with roles.
- The answer card is an `aria-live="polite"` region, the error card is `role="alert"`,
  the toast is `role="status"`, and a bilingual `noscript` fallback is provided.
- `prefers-reduced-motion` disables animations; focus and touch targets are sized for
  phones.

<a id="known-limitations"></a>
<a id="已知限制"></a>
## Known limitations / 已知限制

- No camera scanning or handwriting recognition; input is structured or LaTeX.
- Statistical inference, bivariate inequalities, arbitrary high-order ODEs and custom
  LaTeX macros are outside the kernel.
- Very large pasted expressions are rejected before symbolic work (length/complexity
  budget) to keep the single-threaded UI responsive.
- The full browser test suite is Chromium-based; other modern browsers are expected to
  work (standard DOM/CSS, guarded optional APIs) but are not part of CI.

## Performance / 性能

Measured on 613 oracle cases: 8.6 ms mean, 110 ms worst case, no case above 220 ms.
`app.js` batches formula measurements before writing font sizes to avoid layout
thrashing, caches solve results by a signature, and defers non-urgent work with
`requestIdleCallback` when available.
