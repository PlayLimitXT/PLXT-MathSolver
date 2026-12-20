# Security Policy

## Supported versions

| Version | Supported |
|---|---|
| 2.0.0 | ✅ |
| < 2.0.0 | ❌ (older releases are unsupported) |

## Reporting a vulnerability

Please **do not** open a public issue for security findings. Use GitHub's private
"Report a vulnerability" flow on the repository, or contact the maintainers through the
address listed in the repository profile. Include the input, the affected build, the
observed behaviour and a minimal reproduction. You should receive an acknowledgement
within 7 days.

## Threat model

PLXT MathSolver is a **client-side** application with an offline solver core and an optional,
user-activated AI workspace:

- The solver loads only local files (`vendor/`, `css/`, `js/`, `assets/`, fonts) and makes
  no external request. Verified solver runtime external requests: **0**. There is no account,
  no server-side storage, no sync and no telemetry.
- The optional AI workspace contacts a user-supplied endpoint **only after** the user
  switches to AI mode and sends a request. The Base URL, API Key, model, reasoning effort,
  prompt and chat sessions are stored only in this browser's localStorage (`plxt-ai-*`).
  No endpoint or credential is baked into the shipped source. The application never uploads
  configuration to any third party; the request goes directly from the browser to the
  endpoint the user configured.
- User input never reaches `eval`, `Function`, `document.write` or inline event handlers.
  AI prose is escaped by `richtext.js` before Markdown/KaTeX rendering with `trust: false`;
  user chat messages use `textContent`. The answer submitted through `show_answer` is rendered
  by the same escaping formula renderer (`richtext.js`) used by the solver; its optional LaTeX
  `display` string is typeset with KaTeX under the same `trust: false` policy, with no script
  execution.
- LaTeX input is length-limited, rejects script/URL/event-attribute fragments, and is
  rendered by KaTeX with `trust: false`, expansion/size limits and an output guard.
- The bundled `assets/brand.svg` contains no scripts, external references or event
  attributes. The only URI is the W3C namespace `http://www.w3.org/2000/svg`.
- `localStorage` uses try/catch guards for private mode: a single theme preference
  (`plxt-theme`) and, when the AI workspace is used, local configuration and chat sessions
  (`plxt-ai-*`). Solver expressions and results are not persisted by the offline core.
- Clipboard access uses `navigator.clipboard` with a `document.execCommand` fallback and
  never reads clipboard content without an explicit paste action.

## Known non-goals

- The app is not a sandbox for untrusted HTML: it is a static page opened by the user, not a
  multi-tenant service. Do not host it inside a privileged origin with untrusted content.
- Correctness issues that are not security-relevant (a wrong root, a missing closed form)
  belong in the public issue tracker with the bug report template.

## Hardening checklist for maintainers

- `npm test` (static audit) passes on every commit.
- No new remote URL, no new runtime dependency, no Chinese characters inside JS/CSS comments.
- All `innerHTML` writes escaped; all i18n dictionaries in sync.
- Vendored libraries updated only with their licence texts refreshed in `LICENSES/`.
