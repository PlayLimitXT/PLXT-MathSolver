# Contributing

Thanks for helping improve PLXT MathSolver. This is a zero-build, zero-runtime-dependency
static application: the repository **is** the distributable.

## Getting started

```bash
git clone https://github.com/your-org/PLXT-MathSolver.git
cd PLXT-MathSolver
npm install --ignore-scripts     # dev-only Playwright; never needed to run the app
npm test                        # dependency-free static audit
```

To use the app, just open `index.html`. For a local server (optional):

```bash
python3 -m http.server 8000
# then visit http://localhost:8000/
```

## Ground rules

- **No runtime dependencies.** Vendored `math.js` and `KaTeX` are the only libraries the
  browser loads. Do not add CDNs, remote fonts, analytics or telemetry.
- **ES5-style `var`, no transpiler.** Source must run directly in a browser; keep comments
  in English so the codebase stays consistent with the existing 13 modules.
- **Exactness before decimals.** Prefer BigInt / rational / closed-form answers; attach a
  decimal companion only for non-integer real results.
- **Every step needs evidence.** A new derivation rule must carry a numeric or symbolic
  check payload. Machine search steps must stay marked `machine: true` so the UI hides them.
- **Escape everything.** Any string written through `innerHTML` must go through `esc()` or
  the structured box renderer. No `eval`, no `document.write`, no inline event handlers.
- **Brand is fixed.** Do not reintroduce a custom-logo control or theme-dependent wordmark.
- **i18n in lockstep.** Add every new key to both `zh` and `en` dictionaries in `js/i18n.js`;
  `npm test` fails if the key sets diverge.

## Adding a mathematical capability

1. Implement it in `js/solver.js` (or `js/exact.js` for closed forms) with a verified step.
2. Add independent oracle cases to `tests/oracle/gen_cases.py` and regenerate
   `tests/truth-table.json` with `python3 tests/oracle/gen_cases.py`.
3. Run `npm run verify`. New cases must be judged against SymPy/mpmath, never against the
   kernel's own output.
4. Update `README.md` **and** `README.en.md` if the change is user-visible.

## Pull requests

- Keep changes focused; describe the mathematical behaviour, not just the code.
- Include the exact input / expected / actual triple for bug fixes.
- Tick the verification checklist in the PR template.
- CI runs `npm test`; the browser suites are opt-in but expected locally for kernel changes.

## Reporting bugs

Use the bug report template. Include the expression, operation, parameters, theme, language,
browser and an independent reference value when available. See [SECURITY.md](SECURITY.md)
for anything security-related, and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for community
expectations.
