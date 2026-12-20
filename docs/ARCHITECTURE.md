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
  ├── js/i18n.js                 214 zh / 214 en keys, rule and check names
  ├── js/solver.js               certified kernel: topics, roots, limits, integrals…
  ├── js/exact.js                BigInt, complex, closed forms, radix, decimal companion
  ├── js/augment.js              extra derivations, machine-step filtering
  ├── js/plot.js                 canvas graphing, zoom, roots, intersections
  ├── js/ai.js                   optional AI: config, model fetch, streaming, tools, sessions
  ├── js/richtext.js             safe Markdown + local-KaTeX renderer for AI prose
  └── js/app.js                  state, intents, rendering, events, theme, clipboard
```

Load order matters: the kernel exposes `PLXT.solver`, `exact.js` wraps it with pre-solve
closed forms, `augment.js` wraps `solve()` again to enrich (never change) the answer.
`ai.js` is independent of the solver and is loaded before `app.js`; it contacts the network
only when the user sends a request in AI mode.

## AI workspace / AI 工作区

The AI workspace is an optional layer that shares the editor, answer card and graph panel
with the offline solver. `ai.js` normalises three streaming chat protocols (OpenAI-compatible,
Anthropic, Gemini) into one event stream and drives a tool loop. Four tools are available to
the model: `show_answer` writes the final answer into the native answer area, `compute`
evaluates an expression with the local mathjs engine, `draw_chart` renders a function in the
built-in graph panel, and `ask_user` returns a clarifying reply supplied by the user.
Configuration (Base URL, API Key, model, reasoning effort, prompt, task) and chat sessions
are stored in localStorage and never uploaded by the application. Model ids can be fetched
from the provider's models endpoint or typed manually; none are hardcoded. Both model and
effort use positioned option lists anchored to their inputs; effort is free text so any
provider-specific level is accepted. Only the complete LaTeX of the editor expression is sent
to the model. The workspace is a single chronological conversation: each assistant turn owns
its ordered thinking/tool-call list and rendered answer, so a later turn never overwrites an
earlier one. Thinking tokens accumulate into one logical block. Streaming appends text token
by token to a text node and renders Markdown/KaTeX once at completion; a plain JSON response
is parsed as a fallback when a provider ignores `stream:true`. AI prose is rendered by
`richtext.js` as Markdown with locally bundled KaTeX; both `$...$` / `$$...$$` and LaTeX's own
`\(...\)` / `\[...\]` delimiters are typeset, and all model text is escaped with no script executed.
`show_answer` supplies a machine expression plus an optional LaTeX `display` string. The answer
area typesets `display` with KaTeX, renders a formatted `note` when it is absent, and otherwise
shows the plain expression verbatim; it is never reparsed into the solver's box tree and is
labelled "AI generated". The tool loop stops after `show_answer`, detects repeated
calls, and issues a bounded reminder if a model concludes without submitting an answer. Thinking
and tool events are interleaved in strict chronological order. The request can be stopped at any
time; a generation token ignores late events after a stop. A visible disclaimer states that AI
output may be incorrect.

## Data flow / 数据流

1. The editor maintains a **box tree** (`model.js`): every fraction, radical, power,
   matrix and hole is a node, not a string. Editing retires the previous result; the Solve
   button is the compute trigger, and the symbolic pipeline runs once per deliberate
   action.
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

- `exactArithmetic()` evaluates pure arithmetic with BigInt rationals, preserving every
  digit across large sums, products and cancellation (`0.1+0.2 → 3/10`). Integer
  factorials within an expression are represented as exact BigInt literals; factorial
  ratios reduce to a falling product.
- Factorials are computed with BigInt (`5000!` retains all 16 326 digits). Long integer
  literals bypass JavaScript `Number` in the renderer.
- A structural identity layer covers logarithmic and exponential inverses
  (`log(a)+log(b) → log(a*b)`, `e^(ln a) → a`).
- Polynomial coefficients are obtained through a direct AST walk using integer
  convolution. The same engine performs polynomial normal form
  (`(x+1)^2 → x^2+2*x+1`, `(x^2-1)/(x-1) → x+1`) and provides bounded derivative and
  simplification paths; a multivariate extension expands polynomials in x, y and z
  (`(x+y)^2-(x-y)^2 → 4*x*y`). Complexity budgets bound symbolic work on large trees.
- A quadratic-surd engine operates on the AST to keep radicals in closed form. It
  denests nested radicals (`sqrt((5-sqrt(21))/2) → (sqrt(7)-sqrt(3))/2`), rationalises
  denominators (`12/(2*sqrt(6)) → sqrt(6)`) and solves linear systems with radical
  coefficients by exact Gaussian elimination, including chained equalities. Rewrites are
  cross-checked numerically before display.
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
