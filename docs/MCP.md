# MCP setup

Clone this repository and run `npm ci` with Node.js 22+. Generate the fragment for your client:

```sh
node bin/scope2patch.mjs mcp-config --client claude-desktop --workspace /absolute/path/to/app --out scope2patch-mcp.json
```

Use `codex`, `claude-code`, `cursor`, `vscode`, `gemini`, `opencode`, `windsurf`, `cline`, `roo` or `generic` for other adapters. The generator uses absolute paths to the current Node executable, this clone's entrypoint and the selected workspace. Paths with spaces are separate array elements. Keep the clone installed at that path.

The output is a **fragment**. Merge its server entry with the existing client configuration using the path or UI listed in [COMPATIBILITY.md](COMPATIBILITY.md). Do not replace the whole settings file. Codex output is TOML; VS Code uses the servers object; OpenCode uses a local command array; other adapters use mcpServers. No credentials are generated or saved.

For a direct stdio launch:

```sh
node /absolute/path/to/scope2patch/bin/scope2patch.mjs mcp --workspace /absolute/path/to/app
```

Only MCP messages go to stdout. Fatal startup errors go to stderr. The workspace must exist. All file arguments to tools are relative to this workspace. Parent traversal and symlinks in tool paths are refused. File output never overwrites an existing file.

## Tools

| Tool                    | Input                                                       | Effect                                                              |
| ----------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------- |
| s2p_init_scope          | origin, authorization: owned-or-authorized, optional output | Writes an expiring scope file after the host establishes permission |
| s2p_plan                | scopeFile, optional modules                                 | Returns a plan; performs no network requests                        |
| s2p_inspect             | none                                                        | Reads a bounded repository inventory and source signals             |
| s2p_check_authorization | scopeFile, url, ownerEnv, otherEnv, marker                  | Sends at most two scoped GET requests                               |
| s2p_validate_report     | reportFile                                                  | Validates record fields and evidence categories                     |
| s2p_write_report        | reportFile, optional outputStem                             | Writes JSON, Markdown and inert HTML                                |

The `scope2patch://workflow` resource contains the skill instructions. The `scope2patch_audit` prompt accepts a target description as data. Resource/prompt support varies by client; tools remain available without a slash-command interface.

The check tool accepts **environment variable names**, not credentials. Provide the corresponding bearer tokens to the MCP server process through your client's secure environment mechanism. Merely setting a variable in an unrelated terminal may not make it available to an already-running desktop app. Reconnect after changing the environment. Do not paste token values into chat or commit them to configuration.

## Trust and capabilities

This is a local stdio server. It does not expose an HTTP listener, request LLM credentials or make telemetry calls. The authorization helper contacts only the user-configured exact target origin; the MCP SDK itself transports messages over stdio.

The host decides when to call a tool, what access policy should hold, whether a finding is real and how to patch the application. It also supplies any browser, terminal and file editor. Tool annotations describe behavior; client permission controls are still necessary. GET requests may have effects in poorly designed applications, so choose test routes that are expected to be read-only.

For sensitive workspaces, use a local copy containing only what the review needs. Filesystem containment is a guard against accidental tool path traversal, not an operating-system sandbox or a defense against a hostile local process racing filesystem changes. See [SECURITY-MODEL.md](SECURITY-MODEL.md).
