# Contributing

Start with a small, reproducible change. Good first issues are a client adapter verified against official docs, a synthetic regression fixture or a precision improvement to one source signal.

```sh
npm ci
npm test
npm run format:check
node bin/scope2patch.mjs demo
```

Use Node.js 22+ and ES modules. Core skill helpers must remain dependency-free so installed skills keep working outside this clone. MCP uses the official SDK. Keep stdout free of diagnostics in MCP mode.

For a client adapter, update src/clients.mjs, run the installer/config tests and regenerate the compatibility table with `npm run docs:compat`. Record the client version and the manual result if you actually tested it; do not upgrade generated-config validation to a live-client claim.

For runtime checks, test rejected scope, false positives, redaction and preservation of legitimate behavior. Use loopback fixtures and synthetic accounts only. Never introduce external targets, real secrets or tests that contact production services. Keep a deterministic request/response budget.

For findings, distinguish evidence category validation from verification of the underlying claim. New scanners should expose their limits and output suspected hypotheses until confirmed.

Before opening a PR, run the checks and describe the observable behavior, validation and remaining limitations. Report sensitive security bugs through GitHub private vulnerability reporting.
