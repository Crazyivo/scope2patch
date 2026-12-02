# Agent compatibility matrix

This table is generated from src/clients.mjs. It records adapter coverage, not manual client testing.

| Client         | Native skill path            | MCP config | Setup location                                    |
| -------------- | ---------------------------- | ---------- | ------------------------------------------------- |
| shared         | .agents/skills/scope2patch   | —          | —                                                 |
| codex          | .agents/skills/scope2patch   | toml       | .codex/config.toml                                |
| claude-code    | .claude/skills/scope2patch   | json       | .mcp.json                                         |
| claude-desktop | —                            | json       | Claude Desktop settings → Developer → Edit Config |
| cursor         | .cursor/skills/scope2patch   | json       | .cursor/mcp.json                                  |
| copilot        | .github/skills/scope2patch   | —          | —                                                 |
| vscode         | —                            | vscode     | .vscode/mcp.json                                  |
| gemini         | .gemini/skills/scope2patch   | json       | .gemini/settings.json                             |
| opencode       | .opencode/skills/scope2patch | opencode   | opencode.json                                     |
| windsurf       | .windsurf/skills/scope2patch | json       | ~/.codeium/windsurf/mcp_config.json               |
| cline          | .cline/skills/scope2patch    | json       | Cline → MCP Servers → Configure                   |
| roo            | .roo/skills/scope2patch      | json       | .roo/mcp.json                                     |
| generic        | —                            | json       | Use your client documentation                     |

See the client setup guide in MCP.md. Official docs are linked from src/clients.mjs.
