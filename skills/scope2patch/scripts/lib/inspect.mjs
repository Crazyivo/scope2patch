import { readdir, lstat, readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
const skip = new Set([
  '.git',
  'node_modules',
  '.next',
  'dist',
  'build',
  'coverage',
  '.venv',
  'venv',
  'vendor',
  '.scope2patch',
]);
const sourceExt = new Set([
  '.js',
  '.jsx',
  '.ts',
  '.tsx',
  '.mjs',
  '.cjs',
  '.py',
  '.go',
  '.rb',
  '.php',
  '.java',
  '.cs',
]);
const manifests = new Set([
  'package.json',
  'pyproject.toml',
  'requirements.txt',
  'Cargo.toml',
  'go.mod',
  'Gemfile',
  'composer.json',
]);
const lockfiles = new Set([
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  'uv.lock',
  'poetry.lock',
  'Cargo.lock',
  'go.sum',
  'Gemfile.lock',
  'composer.lock',
]);
const rules = [
  {
    id: 'dynamic-evaluation',
    regex: /\b(?:eval|exec)\s*\(/,
    message: 'Dynamic evaluation: trace input and context before classifying.',
  },
  {
    id: 'process-execution',
    regex: /\b(?:execSync|spawnSync|child_process|shell\s*=\s*True)\b/,
    message: 'Process execution: review untrusted input and argument handling.',
  },
  {
    id: 'raw-html',
    regex: /dangerouslySetInnerHTML|\.innerHTML\s*=/,
    message: 'Raw HTML sink: check sanitization and actual data flow.',
  },
  {
    id: 'wildcard-cors',
    regex: /(?:Access-Control-Allow-Origin[^\n]*\*|cors\s*\(\s*\))/,
    message: 'Permissive CORS signal: inspect credentials, origin policy and runtime behavior.',
  },
];
export async function inspectRepository(root, { maxFiles = 2000, maxSignals = 100 } = {}) {
  if (!Number.isSafeInteger(maxFiles) || maxFiles < 1 || maxFiles > 10000)
    throw new Error('maxFiles must be 1–10000');
  if (!Number.isSafeInteger(maxSignals) || maxSignals < 1 || maxSignals > 1000)
    throw new Error('maxSignals must be 1–1000');
  root = await realpath(root);
  if (!(await lstat(root)).isDirectory()) throw new Error('Repository root must be a directory');
  const result = {
    version: 1,
    kind: 'repository-signals',
    manifests: [],
    lockfiles: [],
    sourceFiles: 0,
    signals: [],
    skipped: { symlinks: 0, largeFiles: 0, secrets: 0, unreadable: 0 },
    truncated: false,
    limits: [
      'Pattern matches are unconfirmed hypotheses, not vulnerabilities.',
      'No dependency advisory database was queried.',
      'Hidden files (except .github) and environment/key files are excluded.',
      'File contents and secret values are not returned.',
    ],
  };
  let visited = 0,
    stop = false;
  async function walk(dir, depth = 0) {
    if (stop) return;
    if (depth > 25) {
      result.truncated = true;
      return;
    }
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      result.skipped.unreadable++;
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (stop) return;
      if (++visited > maxFiles) {
        result.truncated = true;
        stop = true;
        return;
      }
      const full = path.join(dir, entry.name),
        relative = path.relative(root, full).split(path.sep).join('/');
      if (entry.isSymbolicLink()) {
        result.skipped.symlinks++;
        continue;
      }
      if (skip.has(entry.name)) continue;
      if (/(?:^\.env|\.(?:pem|key|p12|pfx)$|credentials|secrets)/i.test(entry.name)) {
        result.skipped.secrets++;
        continue;
      }
      if (entry.name.startsWith('.') && entry.name !== '.github') continue;
      if (entry.isDirectory()) {
        await walk(full, depth + 1);
        continue;
      }
      if (!entry.isFile()) continue;
      if (manifests.has(entry.name)) result.manifests.push(relative);
      if (lockfiles.has(entry.name)) result.lockfiles.push(relative);
      if (!sourceExt.has(path.extname(entry.name))) continue;
      result.sourceFiles++;
      try {
        if ((await lstat(full)).size > 262144) {
          result.skipped.largeFiles++;
          continue;
        }
        const lines = (await readFile(full, 'utf8')).split(/\r?\n/);
        for (let i = 0; i < lines.length; i++)
          for (const rule of rules)
            if (rule.regex.test(lines[i])) {
              if (result.signals.length >= maxSignals) {
                result.truncated = true;
                stop = true;
                break;
              }
              result.signals.push({
                rule: rule.id,
                file: relative,
                line: i + 1,
                status: 'suspected',
                message: rule.message,
              });
            }
        if (stop) break;
        if (stop) break;
      } catch {
        result.skipped.unreadable++;
      }
    }
  }
  await walk(root);
  return result;
}
