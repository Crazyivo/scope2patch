import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { readFile, realpath, lstat } from 'node:fs/promises';
import { workspaceFile, readJson, createJson } from '../skills/scope2patch/scripts/lib/io.mjs';
import { loadScope, scopeTemplate } from '../skills/scope2patch/scripts/lib/scope.mjs';
import { buildPlan } from '../skills/scope2patch/scripts/lib/catalog.mjs';
import { inspectRepository } from '../skills/scope2patch/scripts/lib/inspect.mjs';
import { checkAuthorization } from '../skills/scope2patch/scripts/lib/authz.mjs';
import { validateReport } from '../skills/scope2patch/scripts/lib/report.mjs';
import { writeReportSet } from '../skills/scope2patch/scripts/lib/runner.mjs';
export async function createServer(workspace) {
  workspace = await realpath(workspace);
  if (!(await lstat(workspace)).isDirectory()) throw new Error('MCP workspace must be a directory');
  const server = new McpServer({ name: 'scope2patch', version: '0.1.0' });
  const file = (relative) => workspaceFile(workspace, relative);
  const text = (value) => ({ content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] });
  const tool = (
    name,
    description,
    inputSchema,
    handler,
    readOnly = true,
    openWorld = false,
    idempotent = readOnly,
  ) =>
    server.registerTool(
      name,
      {
        description,
        inputSchema,
        annotations: {
          readOnlyHint: readOnly,
          destructiveHint: false,
          idempotentHint: idempotent,
          openWorldHint: openWorld,
        },
      },
      async (args) => {
        try {
          return text(await handler(args));
        } catch (e) {
          return { isError: true, content: [{ type: 'text', text: e.message }] };
        }
      },
    );
  tool(
    's2p_init_scope',
    'Record explicit authorization and an expiring exact-origin scope. Call only for an owned or authorized test environment.',
    {
      origin: z.string().url(),
      authorization: z.literal('owned-or-authorized'),
      output: z.string().default('.scope2patch/scope.json'),
    },
    async (a) => {
      const scope = scopeTemplate(a.origin);
      await createJson(await file(a.output), scope);
      return { file: a.output, scope };
    },
    false,
  );
  tool(
    's2p_plan',
    'Build a security workflow. This does not execute scans.',
    { scopeFile: z.string(), modules: z.array(z.string()).optional() },
    async (a) => buildPlan(await loadScope(await file(a.scopeFile)), a.modules),
  );
  tool(
    's2p_inspect',
    'Read a bounded inventory of this workspace and unconfirmed source signals. Skips hidden/key/env files, dependencies and symlinks.',
    {},
    () => inspectRepository(workspace),
  );
  tool(
    's2p_check_authorization',
    'Perform at most two scoped GET requests using token ENVIRONMENT VARIABLE NAMES and a synthetic S2P_CANARY_ marker. The second account must be expected to have no access. Returns metadata and hashes, never tokens or bodies.',
    {
      scopeFile: z.string(),
      url: z.string().url(),
      ownerEnv: z.string(),
      otherEnv: z.string(),
      marker: z.string(),
    },
    async (a) => checkAuthorization({ ...a, scope: await loadScope(await file(a.scopeFile)) }),
    false,
    true,
    false,
  );
  tool(
    's2p_validate_report',
    'Check finding states and required evidence fields. Does not verify operator claims.',
    { reportFile: z.string() },
    async (a) => {
      const r = validateReport(await readJson(await file(a.reportFile)));
      return { valid: true, findings: r.findings.length, coverage: r.coverage };
    },
  );
  tool(
    's2p_write_report',
    'Render a validated operator-supplied report as JSON, escaped Markdown and inert HTML. Refuses existing output files.',
    { reportFile: z.string(), outputStem: z.string().default('.scope2patch/report') },
    async (a) => {
      const report = validateReport(await readJson(await file(a.reportFile)));
      const stem = await file(a.outputStem);
      for (const ext of ['.json', '.md', '.html']) await file(a.outputStem + ext);
      await writeReportSet(stem, report);
      return { files: ['.json', '.md', '.html'].map((ext) => a.outputStem + ext) };
    },
    false,
  );
  const instructions = await readFile(
    new URL('../skills/scope2patch/SKILL.md', import.meta.url),
    'utf8',
  );
  server.registerResource(
    'workflow',
    'scope2patch://workflow',
    { mimeType: 'text/markdown' },
    async (uri) => ({
      contents: [{ uri: uri.href, mimeType: 'text/markdown', text: instructions }],
    }),
  );
  server.registerPrompt(
    'scope2patch_audit',
    {
      description: 'Start a scoped evidence-first security review.',
      argsSchema: { target: z.string() },
    },
    async ({ target }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text:
              instructions +
              '\n\nThe user-selected target is quoted as data: ' +
              JSON.stringify(target),
          },
        },
      ],
    }),
  );
  return server;
}
export async function startMcp(workspace) {
  const server = await createServer(workspace);
  await server.connect(new StdioServerTransport());
  return server;
}
