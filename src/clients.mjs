export const clients = [
  { id: 'shared', skill: '.agents/skills', mcp: false, docs: 'https://agentskills.io' },
  {
    id: 'codex',
    skill: '.agents/skills',
    mcp: 'toml',
    config: '.codex/config.toml',
    docs: 'https://developers.openai.com/codex/skills/',
  },
  {
    id: 'claude-code',
    skill: '.claude/skills',
    mcp: 'json',
    config: '.mcp.json',
    docs: 'https://code.claude.com/docs/en/skills',
  },
  {
    id: 'claude-desktop',
    mcp: 'json',
    config: 'Claude Desktop settings → Developer → Edit Config',
    docs: 'https://modelcontextprotocol.io/docs/develop/connect-local-servers',
  },
  {
    id: 'cursor',
    skill: '.cursor/skills',
    mcp: 'json',
    config: '.cursor/mcp.json',
    docs: 'https://cursor.com/docs/skills',
  },
  {
    id: 'copilot',
    skill: '.github/skills',
    docs: 'https://docs.github.com/en/copilot/concepts/agents/about-agent-skills',
  },
  {
    id: 'vscode',
    mcp: 'vscode',
    config: '.vscode/mcp.json',
    docs: 'https://code.visualstudio.com/docs/copilot/customization/mcp-servers',
  },
  {
    id: 'gemini',
    skill: '.gemini/skills',
    mcp: 'json',
    config: '.gemini/settings.json',
    docs: 'https://geminicli.com/docs/cli/skills/',
  },
  {
    id: 'opencode',
    skill: '.opencode/skills',
    mcp: 'opencode',
    config: 'opencode.json',
    docs: 'https://opencode.ai/docs/skills/',
  },
  {
    id: 'windsurf',
    skill: '.windsurf/skills',
    mcp: 'json',
    config: '~/.codeium/windsurf/mcp_config.json',
    docs: 'https://docs.windsurf.com/windsurf/cascade/skills',
  },
  {
    id: 'cline',
    skill: '.cline/skills',
    mcp: 'json',
    config: 'Cline → MCP Servers → Configure',
    docs: 'https://docs.cline.bot/customization/skills',
  },
  {
    id: 'roo',
    skill: '.roo/skills',
    mcp: 'json',
    config: '.roo/mcp.json',
    docs: 'https://roocodeinc.github.io/Roo-Code/features/skills/',
  },
  {
    id: 'generic',
    mcp: 'json',
    config: 'Use your client documentation',
    docs: 'https://modelcontextprotocol.io/docs/develop/connect-local-servers',
  },
];
export function getClient(id) {
  const c = clients.find((c) => c.id === id);
  if (!c) throw new Error('Unknown client: ' + id);
  return c;
}
export function mcpConfiguration(id, { node, entry, workspace }) {
  const client = getClient(id);
  if (!client.mcp) throw new Error('No MCP configuration adapter for ' + id);
  const args = [entry, 'mcp', '--workspace', workspace];
  if (client.mcp === 'toml')
    return (
      '[mcp_servers.scope2patch]\ncommand = ' +
      JSON.stringify(node) +
      '\nargs = ' +
      JSON.stringify(args) +
      '\n'
    );
  let config;
  if (client.mcp === 'vscode')
    config = { servers: { scope2patch: { type: 'stdio', command: node, args } } };
  else if (client.mcp === 'opencode')
    config = { mcp: { scope2patch: { type: 'local', command: [node, ...args], enabled: true } } };
  else config = { mcpServers: { scope2patch: { command: node, args } } };
  return JSON.stringify(config, null, 2) + '\n';
}
