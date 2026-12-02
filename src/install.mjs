import path from 'node:path';
import { cp, mkdir, lstat, readFile, readdir, realpath, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { clients, getClient } from './clients.mjs';
const skillSource = fileURLToPath(new URL('../skills/scope2patch', import.meta.url));
async function assertNoSymlink(root, target) {
  if (!target.startsWith(root + path.sep)) throw new Error('Destination escapes project');
  let part = root;
  for (const item of path.relative(root, target).split(path.sep)) {
    part = path.join(part, item);
    try {
      if ((await lstat(part)).isSymbolicLink())
        throw new Error('Refusing skill path through a symlink: ' + part);
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }
  }
}
async function sameDirectory(left, right) {
  try {
    const entries = await readdir(left, { withFileTypes: true }),
      dest = await readdir(right, { withFileTypes: true });
    if (entries.length !== dest.length) return false;
    for (const e of entries) {
      const other = dest.find((d) => d.name === e.name);
      if (!other || e.isDirectory() !== other.isDirectory() || other.isSymbolicLink()) return false;
      if (e.isDirectory()) {
        if (!(await sameDirectory(path.join(left, e.name), path.join(right, e.name)))) return false;
      } else if (
        !(await readFile(path.join(left, e.name))).equals(await readFile(path.join(right, e.name)))
      )
        return false;
    }
    return true;
  } catch {
    return false;
  }
}
export async function installSkills({
  root = process.cwd(),
  selected,
  all = false,
  dryRun = false,
}) {
  root = await realpath(root);
  if (!(await lstat(root)).isDirectory()) throw new Error('Project root must be a directory');
  const chosen = all ? clients.filter((c) => c.skill) : selected.map(getClient);
  if (chosen.some((c) => !c.skill))
    throw new Error('One selected client has no native skill adapter; use MCP configuration');
  const destinations = [...new Set(chosen.map((c) => path.resolve(root, c.skill, 'scope2patch')))];
  const operations = [];
  for (const destination of destinations) {
    await assertNoSymlink(root, destination);
    let exists = false;
    try {
      await lstat(destination);
      exists = true;
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }
    if (exists && !(await sameDirectory(skillSource, destination)))
      throw new Error(
        'Existing skill differs; move or back it up before installing: ' + destination,
      );
    operations.push({
      destination,
      status: exists ? 'unchanged' : dryRun ? 'would-install' : 'installed',
    });
  }
  if (!dryRun)
    for (const op of operations)
      if (op.status === 'installed') {
        await mkdir(path.dirname(op.destination), { recursive: true });
        const stage = path.join(path.dirname(op.destination), '.scope2patch-' + randomUUID());
        await cp(skillSource, stage, { recursive: true, errorOnExist: true, force: false });
        await rename(stage, op.destination);
      }
  return { dryRun, operations };
}
