# Scope2Patch SDK installation instructions

Use a different setup flow for each client. The matrix distinguishes tested adapter outputs from actual testing in a client UI.

| Client         | Native project skill path                                      | MCP fragment ID  | Where it goes                                             | Status in this release                                               |
| -------------- | -------------------------------------------------------------- | ---------------- | --------------------------------------------------------- | -------------------------------------------------------------------- |
| Codex          | `.agents/skills/scope2patch`                                   | `codex`          | `~/.codex/config.toml` or supported project configuration | Skill copy and TOML fragment tested; Codex UI not manually exercised |
| Claude Code    | `.claude/skills/scope2patch`                                   | `claude-code`    | `.mcp.json` or supported scope                            | Skill copy and MCP fragment tested; client not manually exercised    |
| Claude Desktop | —                                                              | `claude-desktop` | Settings → Developer → Edit Config                        | JSON fragment generated and validated only                           |
| Cursor         | `.cursor/skills/scope2patch`                                   | `cursor`         | `.cursor/mcp.json`                                        | Native copy and JSON fragment tested; client not manually exercised  |
| GitHub Copilot | `.github/skills/scope2patch`                                   | —                | Repository skill directory                                | Directory copy tested only                                           |
| VS Code        | Copilot skill support follows `.github/skills` where available | `vscode`         | `.vscode/mcp.json`                                        | Generic `servers` fragment validated; editor version-dependent       |
| Gemini CLI     | `.gemini/skills/scope2patch`                                   | `gemini`         | `.gemini/settings.json`                                   | Native copy and MCP fragment tested                                  |
| OpenCode       | `.opencode/skills/scope2patch`                                 | `opencode`       | `opencode.json`                                           | Native copy and command-array fragment tested                        |
| Windsurf       | `.windsurf/skills/scope2patch`                                 | `windsurf`       | `~/.codeium/windsurf/mcp_config.json`                     | Native copy and MCP fragment generated                               |
| Cline          | `.cline/skills/scope2patch`                                    | `cline`          | MCP Servers UI/configuration                              | Native copy and MCP fragment generated                               |
| Roo Code       | `.roo/skills/scope2patch`                                      | `roo`            | `.roo/mcp.json`                                           | Native copy and MCP fragment generated                               |
| Generic        | `.agents/skills/scope2patch`                                   | `generic`        | A compatible stdio MCP configuration                      | Generic format only                                                  |

“Generated/tested” means the project's installer wrote the listed directory or its own tests parsed the config fields and confirmed the absolute command, entrypoint and workspace arguments. The release also passes a real MCP SDK client/server handshake over stdio. It does **not** mean the app was launched, authenticated, restarted or tool-called in every listed client. No model/vendor/plan-specific availability is promised.

Official docs:

- [Agent Skills open format](https://agentskills.io/specification)
- [Codex skills](https://developers.openai.com/codex/skills/) and [Codex MCP](https://developers.openai.com/codex/mcp/)
- [Claude Code skills](https://code.claude.com/docs/en/skills) and [MCP](https://code.claude.com/docs/en/mcp)
- [Claude Desktop local MCP servers](https://modelcontextprotocol.io/docs/develop/connect-local-servers)
- [Cursor skills](https://cursor.com/docs/context/skills)
- [GitHub Copilot skills](https://docs.github.com/en/copilot/concepts/agents/about-agent-skills)
- [VS Code MCP servers](https://code.visualstudio.com/docs/copilot/customization/mcp-servers)
- [Gemini CLI skills](https://geminicli.com/docs/cli/skills/)
- [OpenCode skills](https://opencode.ai/docs/skills/) and [MCP](https://opencode.ai/docs/mcp-servers/)
- [Windsurf skills](https://docs.windsurf.com/windsurf/cascade/skills) and [MCP](https://docs.windsurf.com/windsurf/cascade/mcp)
- [Cline skills](https://docs.cline.bot/customization/skills)
- [Roo Code skills](https://roocode.com/docs/features/skills)

MCP config locations and native directories change. Confirm the current official client docs before a release claims new client-version support.
