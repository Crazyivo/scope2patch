import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile, readFile, lstat, symlink, realpath } from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { temporary, validReport } from '../support/fixtures.mjs';
import {
  validateReport,
  renderHtml,
  renderMarkdown,
} from '../skills/scope2patch/scripts/lib/report.mjs';
import { writeReportSet } from '../skills/scope2patch/scripts/lib/runner.mjs';
import { workspaceFile } from '../skills/scope2patch/scripts/lib/io.mjs';
import { inspectRepository } from '../skills/scope2patch/scripts/lib/inspect.mjs';
import { installSkills } from '../src/install.mjs';
import { clients, mcpConfiguration } from '../src/clients.mjs';
test('verified-fixed cannot skip reproduction, patch, retest or regression categories', () => {
  const r = validReport();
  r.findings[0].status = 'verified-fixed';
  for (const kind of ['reproduction', 'patch', 'retest', 'regression']) {
    assert.throws(() => validateReport(r));
    r.findings[0].evidence.push({ kind, detail: 'Synthetic evidence category' });
  }
  assert.equal(validateReport(r), r);
  for (const kind of ['reproduction', 'patch', 'retest', 'regression']) {
    const copy = structuredClone(r);
    copy.findings[0].evidence = copy.findings[0].evidence.filter((e) => e.kind !== kind);
    assert.throws(() => validateReport(copy));
  }
});
test('duplicate ids, missing dismissal reasons and unsafe evidence references are refused', () => {
  const r = validReport();
  r.findings.push({ ...r.findings[0] });
  assert.throws(() => validateReport(r));
  const d = validReport();
  d.findings[0].status = 'dismissed';
  assert.throws(() => validateReport(d));
  for (const ref of ['../token', '/absolute', 'https://invalid.test/x', 'x\\y']) {
    const e = validReport();
    e.findings[0].evidence = [{ kind: 'note', detail: 'test', ref }];
    assert.throws(() => validateReport(e));
  }
});
test('HTML and Markdown escape active markup in supplied evidence', () => {
  const r = validReport();
  r.title = '<script>alert(1)</script>';
  r.findings[0].summary = '[click](javascript:alert(1)) <img src=x onerror=alert(1)>';
  const html = renderHtml(r),
    md = renderMarkdown(r);
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<img '));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes("default-src 'none'"));
  assert.ok(!md.includes('[click](javascript:'));
  assert.ok(!md.includes('<img'));
});
test('report generation does not overwrite evidence, including partial output sets', async (t) => {
  const root = await temporary(t),
    stem = path.join(root, 'report');
  await writeReportSet(stem, validReport());
  const original = await readFile(stem + '.json', 'utf8');
  await assert.rejects(writeReportSet(stem, validReport()), /already exists/);
  assert.equal(await readFile(stem + '.json', 'utf8'), original);
  await writeFile(path.join(root, 'partial.html'), 'keep');
  await assert.rejects(writeReportSet(path.join(root, 'partial'), validReport()));
  await assert.rejects(lstat(path.join(root, 'partial.json')), { code: 'ENOENT' });
});
test('workspace tool paths cannot escape or traverse symlinks/junctions', async (t) => {
  const root = await temporary(t);
  await assert.rejects(workspaceFile(root, '../outside'));
  await assert.rejects(workspaceFile(root, path.resolve(root, 'absolute')));
  const actual = path.join(root, 'actual');
  await mkdir(actual);
  await symlink(
    actual,
    path.join(root, 'linked'),
    process.platform === 'win32' ? 'junction' : 'dir',
  );
  await assert.rejects(workspaceFile(root, 'linked/out.json'), /Symlinks/);
  const safeFile = await workspaceFile(root, 'safe/out.json');
  assert.equal(path.relative(await realpath(root), safeFile), path.join('safe', 'out.json'));
});
test('all native adapters dry-run cleanly, install complete portable skills, and are idempotent', async (t) => {
  const root = await temporary(t),
    preview = await installSkills({ root, all: true, dryRun: true });
  assert.equal(
    preview.operations.length,
    new Set(clients.filter((c) => c.skill).map((c) => c.skill)).size,
  );
  await assert.rejects(lstat(path.join(root, '.agents')), { code: 'ENOENT' });
  const installed = await installSkills({ root, all: true });
  assert.ok(installed.operations.every((op) => op.status === 'installed'));
  const again = await installSkills({ root, all: true });
  assert.ok(again.operations.every((op) => op.status === 'unchanged'));
  const helper = path.join(root, '.agents/skills/scope2patch/scripts/scope2patch.mjs');
  const check = spawnSync(process.execPath, [helper, 'inspect', '--root', root], {
    encoding: 'utf8',
    windowsHide: true,
  });
  assert.equal(check.status, 0, check.stderr);
  assert.equal(JSON.parse(check.stdout).kind, 'repository-signals');
});
test('install preflight preserves differing skills and refuses symlink destinations', async (t) => {
  const root = await temporary(t),
    existing = path.join(root, '.claude/skills/scope2patch');
  await mkdir(existing, { recursive: true });
  await writeFile(path.join(existing, 'SKILL.md'), 'keep');
  await assert.rejects(installSkills({ root, selected: ['codex', 'claude-code'] }), /differs/);
  await assert.rejects(lstat(path.join(root, '.agents')), { code: 'ENOENT' });
  assert.equal(await readFile(path.join(existing, 'SKILL.md'), 'utf8'), 'keep');
  const actual = path.join(root, 'actual');
  await mkdir(actual);
  await symlink(
    actual,
    path.join(root, '.cursor'),
    process.platform === 'win32' ? 'junction' : 'dir',
  );
  await assert.rejects(installSkills({ root, selected: ['cursor'] }), /symlink/);
});
test('configuration fragments preserve launch arguments including spaces and never add token fields', () => {
  const launch = {
    node: 'C:\\Program Files\\nodejs\\node.exe',
    entry: 'C:\\My Project\\bin\\scope2patch.mjs',
    workspace: 'C:\\My Workspace',
  };
  for (const c of clients.filter((c) => c.mcp)) {
    const text = mcpConfiguration(c.id, launch);
    assert.ok(!text.includes('TOKEN'));
    if (c.mcp === 'toml') {
      assert.ok(text.startsWith('[mcp_servers.scope2patch]'));
      const [command, args] = text
        .trim()
        .split('\n')
        .slice(1)
        .map((line) => JSON.parse(line.slice(line.indexOf('=') + 1)));
      assert.equal(command, launch.node);
      assert.deepEqual(args, [launch.entry, 'mcp', '--workspace', launch.workspace]);
    } else {
      const data = JSON.parse(text);
      if (c.mcp === 'opencode')
        assert.deepEqual(data.mcp.scope2patch.command, [
          launch.node,
          launch.entry,
          'mcp',
          '--workspace',
          launch.workspace,
        ]);
      else {
        const server = c.mcp === 'vscode' ? data.servers.scope2patch : data.mcpServers.scope2patch;
        assert.equal(server.command, launch.node);
        assert.deepEqual(server.args, [launch.entry, 'mcp', '--workspace', launch.workspace]);
      }
    }
  }
});
test('repository inspection emits hypotheses without file contents and skips env/key files, dependencies and symlinks', async (t) => {
  const root = await temporary(t);
  await writeFile(path.join(root, 'app.js'), 'element.innerHTML = input; // DO_NOT_EMIT_THIS');
  await writeFile(path.join(root, '.env'), 'DO_NOT_EMIT_SECRET');
  await writeFile(path.join(root, 'server.key'), 'DO_NOT_EMIT_KEY');
  await writeFile(path.join(root, 'package.json'), '{}');
  await writeFile(path.join(root, 'package-lock.json'), 'DO_NOT_READ_LOCK_CONTENT');
  await mkdir(path.join(root, 'node_modules'));
  await writeFile(path.join(root, 'node_modules', 'noise.js'), 'eval(input)');
  const r = await inspectRepository(root);
  assert.equal(r.sourceFiles, 1);
  assert.equal(r.signals[0].status, 'suspected');
  assert.deepEqual(r.manifests, ['package.json']);
  assert.deepEqual(r.lockfiles, ['package-lock.json']);
  assert.equal(r.skipped.secrets, 2);
  assert.ok(!JSON.stringify(r).includes('DO_NOT_'));
  const bounded = await inspectRepository(root, { maxFiles: 1 });
  assert.equal(bounded.truncated, true);
  await assert.rejects(inspectRepository(root, { maxFiles: 0 }));
  await assert.rejects(inspectRepository(root, { maxSignals: 1001 }));
  const crowded = path.join(root, 'crowded');
  await mkdir(crowded);
  for (let i = 0; i < 20; i++)
    await writeFile(path.join(crowded, i + '.js'), 'eval(input); value.innerHTML = input;');
  const boundedSignals = await inspectRepository(crowded, { maxSignals: 1 });
  assert.equal(boundedSignals.signals.length, 1);
  assert.equal(boundedSignals.truncated, true);
});
