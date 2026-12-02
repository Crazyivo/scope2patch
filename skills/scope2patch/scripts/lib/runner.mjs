import path from 'node:path';
import { createJson, createText, readJson } from './io.mjs';
import { loadScope, scopeTemplate } from './scope.mjs';
import { buildPlan } from './catalog.mjs';
import { inspectRepository } from './inspect.mjs';
import { checkAuthorization } from './authz.mjs';
import { validateReport, renderHtml, renderMarkdown } from './report.mjs';
export function parseArgs(args) {
  const out = Object.assign(Object.create(null), { _: [] });
  for (let i = 0; i < args.length; i++) {
    const item = args[i];
    if (!item.startsWith('--')) {
      out._.push(item);
      continue;
    }
    const key = item.slice(2);
    if (!key || key.includes('=') || Object.hasOwn(out, key))
      throw new Error('Use each --option once, with a space before its value');
    out[key] = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i] : true;
  }
  return out;
}
export function options(args, allowed, required = []) {
  for (const key of Object.keys(args))
    if (key !== '_' && !allowed.includes(key)) throw new Error('Unknown option --' + key);
  if (args._.length) throw new Error('Unexpected argument: ' + args._[0]);
  for (const key of required)
    if (typeof args[key] !== 'string' || !args[key]) throw new Error('Missing --' + key + ' value');
  for (const key of allowed) {
    const flag = ['dry-run', 'all', 'help'].includes(key);
    if (args[key] === true && !flag) throw new Error('--' + key + ' requires a value');
    if (flag && args[key] !== undefined && args[key] !== true)
      throw new Error('--' + key + ' is a flag; omit its value');
  }
}
export async function writeReportSet(stem, report) {
  validateReport(report);
  const data = [
    ['.json', JSON.stringify(report, null, 2) + '\n'],
    ['.md', renderMarkdown(report)],
    ['.html', renderHtml(report)],
  ];
  // Exclusive writes preserve any existing operator evidence.
  const { lstat } = await import('node:fs/promises');
  for (const [ext] of data)
    try {
      await lstat(stem + ext);
      throw new Error('Report output already exists: ' + stem + ext);
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }
  for (const [ext, text] of data) await createText(stem + ext, text);
  return data.map(([ext]) => path.resolve(stem + ext));
}
export async function runCore(command, args) {
  if (command === 'scope') {
    options(args, ['origin', 'out'], ['origin', 'out']);
    const scope = scopeTemplate(args.origin);
    await createJson(args.out, scope);
    return { file: path.resolve(args.out), scope };
  }
  if (command === 'plan') {
    options(args, ['scope', 'modules'], ['scope']);
    return buildPlan(await loadScope(args.scope), args.modules?.split(','));
  }
  if (command === 'inspect') {
    options(args, ['root']);
    return inspectRepository(args.root ?? process.cwd());
  }
  if (command === 'check-authz') {
    options(
      args,
      ['scope', 'url', 'owner-env', 'other-env', 'marker', 'out'],
      ['scope', 'url', 'owner-env', 'other-env', 'marker'],
    );
    const result = await checkAuthorization({
      scope: await loadScope(args.scope),
      url: args.url,
      ownerEnv: args['owner-env'],
      otherEnv: args['other-env'],
      marker: args.marker,
    });
    if (args.out) await createJson(args.out, result);
    if (result.outcome === 'exposed') process.exitCode = 2;
    else if (result.outcome === 'inconclusive') process.exitCode = 3;
    return result;
  }
  if (command === 'report') {
    options(args, ['input', 'out'], ['input', 'out']);
    return { files: await writeReportSet(args.out, await readJson(args.input)) };
  }
  throw new Error('Unknown command: ' + command);
}
