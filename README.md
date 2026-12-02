<div align="center">

# Scope2Patch

**Find. Prove. Patch. Recheck.**

A portable security skill for coding agents, with a CLI and MCP server.

[![CI](https://github.com/Crazyivo/scope2patch/actions/workflows/ci.yml/badge.svg)](https://github.com/Crazyivo/scope2patch/actions/workflows/ci.yml)
[![MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B-43853d)](package.json)

[Quick start](#quick-start) · [Agent compatibility](docs/COMPATIBILITY.md) · [MCP setup](docs/MCP.md) · [Русский](README.ru.md)

</div>

![The included local fixture exposes an invoice, applies its predefined ownership patch, and passes the recheck.](docs/demo.svg)

Security findings should come with a reproducible case, a fix at the right boundary, and a test that catches the bug if it returns. Scope2Patch gives coding agents that workflow and portable helpers to support it.

**Version 0.1.0 is a working skill and toolkit.** Your host agent reviews code, makes application-specific checks and writes patches. The toolkit provides bounded repository signals, one two-account GET check, structured finding validation and reports. It does not autonomously pentest every kind of application.

## Quick start

Requires Node.js 22+ and a coding agent. No Scope2Patch API key, service account or telemetry. Your chosen agent may have its own service costs.

```sh
git clone https://github.com/Crazyivo/scope2patch.git
cd scope2patch
npm ci

# Run the local, synthetic find → patch → recheck demonstration.
node bin/scope2patch.mjs demo

# Preview and install into your application's project directory.
node bin/scope2patch.mjs install --client codex,claude-code --root /path/to/your/app --dry-run
node bin/scope2patch.mjs install --client codex,claude-code --root /path/to/your/app
```

On Windows, use an absolute path such as `"C:\Projects\my-app"`. In PowerShell, `npm.cmd ci` also works if script execution policy blocks `npm`.

In your agent, invoke `$scope2patch` (Codex), `/scope2patch` (Claude Code), or request the skill through your client's interface:

> Use Scope2Patch to review this local application. Check whether one test user can access another user's resources, fix confirmed issues, and add regression tests. Use only the supplied test accounts and local target. Report what was actually tested.

Add `.scope2patch/` to the **application repository's** ignore file before saving evidence. Installation copies a self-contained skill into the project; it does not edit your global agent settings or overwrite an existing differing skill. `--all` installs every native adapter; choose your actual clients to avoid duplicate discovery in clients that read multiple directories.

## What works today

| Capability           | Implemented behavior                                                                                   |
| -------------------- | ------------------------------------------------------------------------------------------------------ |
| Portable skill       | A scoped review → reproduction → patch → retest workflow, with targeted playbooks                      |
| Client installer     | 10 native directory adapters; dry-run, preflight conflict checks, identical-install detection          |
| MCP server           | Six tools, a workflow resource and a starter prompt; stdio transport                                   |
| Repository inventory | Bounded file/manifests inventory and four source-signal patterns; signals stay suspected               |
| Authorization helper | At most two exact-origin GET requests with different bearer-token variables and a synthetic marker     |
| Finding records      | Evidence categories required for confirmed, patched and verified-fixed states                          |
| Reports              | JSON, escaped Markdown and inert HTML with explicit coverage                                           |
| Local demonstration  | A deliberately vulnerable loopback fixture, a predefined ownership patch and an independent regression |

No dependency advisory lookup, general browser automation, password attack, arbitrary exploit engine or automated patch generator is built into the CLI. The skill guides the host agent's work using its existing capabilities. Rendering a report validates its fields, not the truth of supplied evidence.

## Connect your agent

Native skill adapters: **Codex, Claude Code, Cursor, GitHub Copilot, Gemini CLI, OpenCode, Windsurf, Cline, Roo Code**, and the shared **.agents** directory.

MCP configuration generators: **Claude Desktop, Claude Code, Codex, Cursor, VS Code, Gemini CLI, OpenCode, Windsurf, Cline, Roo Code**, and a **generic stdio** fragment.

```sh
# Print supported adapters and their official documentation.
node bin/scope2patch.mjs clients

# Generate a fragment without modifying the client's existing settings.
node bin/scope2patch.mjs mcp-config --client claude-desktop --workspace /path/to/your/app --out scope2patch-mcp.json
```

Merge the generated fragment into the client's MCP configuration, then restart or reconnect. Keep this clone and Node.js at the generated paths. Claude Desktop uses MCP; it does not use the project skill-directory installer.

**Compatibility status:** native copies, generated launch arguments and a real SDK stdio exchange are tested. The individual clients have not been opened and tested with this release. Configuration validation is not an end-to-end client certification. Client versions, policy and plan restrictions may affect discovery and tool access. See the [compatibility matrix](docs/COMPATIBILITY.md).

## A bounded runtime check

Use an application you own or are authorized to test. Supply an exact local/staging origin, two synthetic accounts, a resource that should belong only to the owner, and a marker in that resource.

```sh
node bin/scope2patch.mjs scope --origin http://127.0.0.1:3000 --out .scope2patch/scope.json
node bin/scope2patch.mjs plan --scope .scope2patch/scope.json --modules authorization

# PowerShell example with synthetic test credentials only:
$env:S2P_OWNER_TOKEN='synthetic-owner-token'
$env:S2P_OTHER_TOKEN='synthetic-other-token'
# For real environments, load tokens from your secure secret store.
node bin/scope2patch.mjs check-authz --scope .scope2patch/scope.json --url http://127.0.0.1:3000/invoices/test-id --owner-env S2P_OWNER_TOKEN --other-env S2P_OTHER_TOKEN --marker S2P_CANARY_invoice_alice --out .scope2patch/check.json
```

The helper refuses redirects, query strings, excluded paths, expired scopes and oversized responses. It omits token values and bodies from results. Scope expires after 24 hours by default; edit its JSON to narrow origins, paths, timeout and per-invocation request budget. An authorization assertion in a file is not proof of ownership. Each invocation has its own budget; this is not a persistent rate limiter.

| Result       | Meaning                                                                         | Exit code |
| ------------ | ------------------------------------------------------------------------------- | --------- |
| denied       | Owner baseline contains the marker; other actor receives 401/403/404 without it | 0         |
| exposed      | Owner and other actor both receive the supplied marker with a 2xx response      | 2         |
| inconclusive | The baseline or second response does not support either conclusion              | 3         |
| error        | Invalid scope, transport error, redirect or another failed precondition         | 1         |

An exposed marker is a vulnerability only if the second account should be denied. A denied result covers one account/resource relation, not an application's security level.

## Evidence and reports

```sh
node bin/scope2patch.mjs inspect --root /path/to/your/app
node bin/scope2patch.mjs report --input examples/report.json --out .scope2patch/example-report
npm test
```

Finding states: `suspected → confirmed → patched → verified-fixed`, plus `dismissed` and `untested`. A verified-fixed record requires reproduction, patch, retest and regression evidence categories. Coverage names both tested and untested areas. Read the [evidence format](skills/scope2patch/references/evidence.md) and [tooling limits](docs/SECURITY-MODEL.md).

The demo writes source before/after, redacted checks, a small patch, a runnable regression, its output and three report formats into a new directory. It starts only temporary loopback servers. The patch is predefined for the fixture; it demonstrates the evidence loop without claiming autonomous repair.

## Contribute

Useful first contributions include a verified client setup, a new synthetic authorization fixture, or a source signal backed by precision tests. See [CONTRIBUTING.md](CONTRIBUTING.md). Security issues belong in [private vulnerability reporting](https://github.com/Crazyivo/scope2patch/security/advisories/new), not public reports containing tokens or exploit details.

Planned, not implemented: cookie/session request adapters, richer role/tenant cases, optional external-scanner import, change-focused PR review and more client-level integration checks. We do not promise a star count or universal protection.

MIT licensed. “Scope2Patch” is a project name, not a security guarantee.
