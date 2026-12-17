# Security Policy

## Supported versions

| Version | Supported |
|---|---|
| 1.1.1 | ✅ |
| < 1.1.1 | ❌ (older releases are unsupported) |

## Reporting a vulnerability

Please **do not** open a public issue for security findings. Use GitHub's private
"Report a vulnerability" flow on the repository, or contact the maintainers through the
address listed in the repository profile. Include the input, the affected build, the
observed behaviour and a minimal reproduction. You should receive an acknowledgement
within 7 days.

## Threat model

PLXT MathSolver is an **offline, client-side** application:

- It loads only local files (`vendor/`, `css/`, `js/`, `assets/`, fonts). Verified runtime
  external requests: **0**. There is no account, no server, no sync and no telemetry.
- User input never reaches `eval`, `Function`, `document.write` or inline event handlers.
  Dynamic DOM is built with `textContent` or escaped through `esc()`; the structured
  formula renderer also escapes model values.
- LaTeX input is length-limited, rejects script/URL/event-attribute fragments, and is
  rendered by KaTeX with `trust: false`, expansion/size limits and an output guard.
- The bundled `assets/brand.svg` contains no scripts, external references or event
  attributes. The only URI is the W3C namespace `http://www.w3.org/2000/svg`.
- `localStorage` stores a single theme preference (`plxt-theme`) with try/catch guards for
  private mode. No mathematical results or user expressions are persisted.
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
