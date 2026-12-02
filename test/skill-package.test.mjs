import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, lstat, realpath } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
test('portable installed skill resolves its references and dependency-free helpers', async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'scope2patch-skill-pack-'));
  t.after(async () => {
    const actual = await realpath(dir);
    const tempRoot = await realpath(os.tmpdir());
    if (
      path.dirname(actual).toLowerCase() !== tempRoot.toLowerCase() ||
      !path.basename(actual).startsWith('scope2patch-skill-pack-')
    )
      throw Error('unexpected test cleanup target');
    await rm(actual, { recursive: true, force: true });
  });
  const result = spawnSync(
    process.execPath,
    ['bin/scope2patch.mjs', 'install', '--client', 'codex', '--root', dir],
    { encoding: 'utf8' },
  );
  assert.equal(result.status, 0, result.stderr);
  const skill = path.join(dir, '.agents/skills/scope2patch'),
    text = await readFile(path.join(skill, 'SKILL.md'), 'utf8');
  for (const reference of ['review-playbooks.md', 'evidence.md']) {
    assert.ok(text.includes('(references/' + reference + ')'));
    await lstat(path.join(skill, 'references', reference));
  }
  assert.ok(text.includes('name: scope2patch'));
  assert.ok(text.includes('description:'));
  const helper = spawnSync(
    process.execPath,
    [path.join(skill, 'scripts/scope2patch.mjs'), 'inspect', '--root', dir],
    { encoding: 'utf8' },
  );
  assert.equal(helper.status, 0, helper.stderr);
  assert.equal(JSON.parse(helper.stdout).kind, 'repository-signals');
  assert.ok((await readdir(path.join(skill, 'scripts/lib'))).includes('scope.mjs'));
});
