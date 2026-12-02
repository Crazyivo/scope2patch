import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFile, readFile } from 'node:fs/promises';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { temporary, validReport } from '../support/fixtures.mjs';
import { runDemo } from '../src/demo.mjs';
const entry = fileURLToPath(new URL('../bin/scope2patch.mjs', import.meta.url));
test('real MCP stdio handshake lists tools, resources, prompts and executes a confined workflow', async (t) => {
  const root = await temporary(t);
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [entry, 'mcp', '--workspace', root],
    stderr: 'pipe',
  });
  const client = new Client({ name: 'scope2patch-test', version: '1.0.0' });
  t.after(async () => client.close());
  await client.connect(transport);
  const tools = await client.listTools();
  assert.equal(tools.tools.length, 6);
  assert.ok(
    (await client.listResources()).resources.some((r) => r.uri === 'scope2patch://workflow'),
  );
  assert.ok((await client.listPrompts()).prompts.some((p) => p.name === 'scope2patch_audit'));
  const instructions = await client.readResource({ uri: 'scope2patch://workflow' });
  assert.ok(instructions.contents[0].text.includes('Scope2Patch'));
  const call = async (name, args = {}) => client.callTool({ name, arguments: args });
  const init = await call('s2p_init_scope', {
    origin: 'http://127.0.0.1:3000',
    authorization: 'owned-or-authorized',
  });
  assert.ok(!init.isError);
  const plan = await call('s2p_plan', {
    scopeFile: '.scope2patch/scope.json',
    modules: ['authorization'],
  });
  assert.ok(!plan.isError);
  assert.equal(JSON.parse(plan.content[0].text).modules.length, 1);
  const forbidden = await call('s2p_plan', { scopeFile: '../outside.json' });
  assert.equal(forbidden.isError, true);
  const inspect = await call('s2p_inspect');
  assert.equal(JSON.parse(inspect.content[0].text).kind, 'repository-signals');
  const report = validReport();
  await writeFile(path.join(root, 'findings.json'), JSON.stringify(report));
  assert.ok(!(await call('s2p_validate_report', { reportFile: 'findings.json' })).isError);
  const rendered = await call('s2p_write_report', { reportFile: 'findings.json' });
  assert.ok(!rendered.isError);
  assert.ok(
    (await readFile(path.join(root, '.scope2patch/report.html'), 'utf8')).startsWith(
      '<!doctype html>',
    ),
  );
  assert.equal((await call('s2p_write_report', { reportFile: 'findings.json' })).isError, true);
});
test('teaching demo reproduces, patches, rechecks and executes an independent regression', async (t) => {
  const root = await temporary(t),
    out = path.join(root, 'demo');
  const result = await runDemo(out);
  assert.equal(result.before, 'exposed');
  assert.equal(result.after, 'denied');
  assert.equal(result.regression, 'passed');
  const before = JSON.parse(await readFile(path.join(out, 'before.json'), 'utf8')),
    after = JSON.parse(await readFile(path.join(out, 'after.json'), 'utf8'));
  assert.equal(before.other.status, 200);
  assert.equal(after.other.status, 404);
  assert.equal(after.baseline.status, 200);
  const report = JSON.parse(await readFile(path.join(out, 'report.json'), 'utf8'));
  assert.equal(report.findings[0].status, 'verified-fixed');
  await assert.rejects(runDemo(out), { code: 'EEXIST' });
});
