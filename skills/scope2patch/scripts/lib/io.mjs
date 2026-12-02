import { readFile, writeFile, mkdir, open, lstat, realpath } from 'node:fs/promises';
import path from 'node:path';
export async function readJson(file, max = 2_000_000) {
  const stat = await lstat(file);
  if (!stat.isFile() || stat.size > max)
    throw new Error('Expected a regular JSON file under ' + max + ' bytes: ' + file);
  return JSON.parse(await readFile(file, 'utf8'));
}
export async function createJson(file, data) {
  await mkdir(path.dirname(path.resolve(file)), { recursive: true });
  const handle = await open(file, 'wx', 0o600);
  try {
    await handle.writeFile(JSON.stringify(data, null, 2) + '\n');
  } finally {
    await handle.close();
  }
}
export async function createText(file, text) {
  await mkdir(path.dirname(path.resolve(file)), { recursive: true });
  await writeFile(file, text, { flag: 'wx', mode: 0o600 });
}
export async function workspaceFile(root, relative) {
  if (path.isAbsolute(relative) || !relative || relative.includes('\0'))
    throw new Error('Use a relative workspace path');
  const base = await realpath(root);
  const result = path.resolve(base, relative);
  if (!result.startsWith(base + path.sep)) throw new Error('Path escapes the workspace');
  let current = base;
  for (const part of path.relative(base, result).split(path.sep)) {
    current = path.join(current, part);
    try {
      if ((await lstat(current)).isSymbolicLink())
        throw new Error('Symlinks are not allowed in tool output paths');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  return result;
}
