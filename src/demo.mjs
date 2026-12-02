import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { scopeTemplate } from '../skills/scope2patch/scripts/lib/scope.mjs';
import { checkAuthorization } from '../skills/scope2patch/scripts/lib/authz.mjs';
import { createJson } from '../skills/scope2patch/scripts/lib/io.mjs';
import { writeReportSet } from '../skills/scope2patch/scripts/lib/runner.mjs';
const regression = [
  "import test from 'node:test';",
  "import assert from 'node:assert/strict';",
  "import {startLab} from './app.fixed.mjs';",
  "test('owner retains access; another account and anonymous caller are denied',async()=>{",
  ' const app=await startLab();',
  ' try {',
  "  const url=app.origin+'/invoices/invoice-alice';",
  "  const owner=await fetch(url,{headers:{authorization:'Bearer s2p_lab_alice'}});",
  "  assert.equal(owner.status,200);assert.equal((await owner.json()).marker,'S2P_CANARY_invoice_alice');",
  "  const other=await fetch(url,{headers:{authorization:'Bearer s2p_lab_bob'}});",
  "  assert.equal(other.status,404);assert.ok(!(await other.text()).includes('S2P_CANARY_invoice_alice'));",
  '  const anonymous=await fetch(url);assert.equal(anonymous.status,401);await anonymous.text();',
  ' } finally {await app.close();}',
  '});',
  '',
].join('\n');
export async function runDemo(destination) {
  const output = path.resolve(
    destination ?? path.join('.scope2patch', 'demo-' + Date.now() + '-' + randomUUID().slice(0, 8)),
  );
  await mkdir(path.dirname(output), { recursive: true });
  await mkdir(output); // An existing directory is always refused.
  const source = await readFile(new URL('../examples/lab/app.mjs', import.meta.url), 'utf8');
  const guard = 'if (!invoice) {';
  if (source.split(guard).length !== 2)
    throw new Error('Teaching fixture guard changed; refusing an ambiguous patch');
  const fixed = source.replace(guard, 'if (!invoice || invoice.owner !== actor) {');
  const beforeFile = path.join(output, 'app.vulnerable.mjs'),
    afterFile = path.join(output, 'app.fixed.mjs');
  await writeFile(beforeFile, source, { flag: 'wx' });
  await writeFile(afterFile, fixed, { flag: 'wx' });
  const env = { S2P_LAB_OWNER: 's2p_lab_alice', S2P_LAB_OTHER: 's2p_lab_bob' };
  const evaluate = async (file) => {
    const { startLab } = await import(pathToFileURL(file).href),
      app = await startLab();
    try {
      return await checkAuthorization(
        {
          scope: scopeTemplate(app.origin),
          url: app.origin + '/invoices/invoice-alice',
          ownerEnv: 'S2P_LAB_OWNER',
          otherEnv: 'S2P_LAB_OTHER',
          marker: 'S2P_CANARY_invoice_alice',
        },
        { env },
      );
    } finally {
      await app.close();
    }
  };
  const before = await evaluate(beforeFile),
    after = await evaluate(afterFile);
  if (before.outcome !== 'exposed' || after.outcome !== 'denied')
    throw new Error('Demo did not reproduce and repair the expected fixture behavior');
  await createJson(path.join(output, 'before.json'), before);
  await createJson(path.join(output, 'after.json'), after);
  await writeFile(
    path.join(output, 'fix.diff'),
    '--- app.vulnerable.mjs\n+++ app.fixed.mjs\n@@\n-    ' +
      guard +
      '\n+    if (!invoice || invoice.owner !== actor) {\n',
    { flag: 'wx' },
  );
  await writeFile(path.join(output, 'regression.test.mjs'), regression, { flag: 'wx' });
  const testRun = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['--test', path.join(output, 'regression.test.mjs')], {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    let log = '';
    child.stdout.on('data', (d) => {
      log += d;
    });
    child.stderr.on('data', (d) => {
      log += d;
    });
    child.once('error', reject);
    child.once('exit', (code) => resolve({ code, log }));
  });
  await writeFile(path.join(output, 'regression.txt'), testRun.log, { flag: 'wx' });
  if (testRun.code !== 0) throw new Error('Demo regression failed; inspect ' + output);
  const report = {
    version: 1,
    title: 'Scope2Patch: local ownership-check demonstration',
    findings: [
      {
        id: 'S2P-LAB-001',
        title: 'Another test user can read Alice’s synthetic invoice',
        severity: 'high',
        status: 'verified-fixed',
        summary:
          'A known vulnerable teaching fixture returned the synthetic invoice to Bob. Adding the owner guard denies Bob and preserves Alice’s access. The demo uses a predefined one-line patch; it is not an autonomous exploit or repair engine.',
        evidence: [
          {
            kind: 'reproduction',
            detail:
              'Owner and unrelated account both received HTTP 200 with the expected synthetic marker.',
            ref: 'before.json',
          },
          {
            kind: 'patch',
            detail: 'Added invoice.owner !== actor to the server-side resource guard.',
            ref: 'fix.diff',
          },
          {
            kind: 'retest',
            detail:
              'The same owner/other check now returns 200 for Alice and 404 without the marker for Bob.',
            ref: 'after.json',
          },
          {
            kind: 'regression',
            detail:
              'Independent node:test requests verify owner, other-account and anonymous access.',
            ref: 'regression.test.mjs',
          },
        ],
      },
    ],
    coverage: [
      {
        area: 'One invoice ownership relation',
        status: 'tested',
        detail: 'Local synthetic accounts; before/after check plus three regression assertions.',
      },
      {
        area: 'Other routes, roles, tenancy, dependencies, authentication lifecycle and AI tools',
        status: 'untested',
        detail: 'Outside this deliberately narrow teaching demonstration.',
      },
    ],
  };
  const reports = await writeReportSet(path.join(output, 'report'), report);
  return {
    output,
    before: before.outcome,
    after: after.outcome,
    regression: 'passed',
    reports,
    note: 'Deterministic teaching fixture and predefined patch; host agents perform real application analysis and code changes.',
  };
}
