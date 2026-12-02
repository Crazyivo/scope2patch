import { mkdtemp, rm, realpath } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
export async function temporary(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'scope2patch-test-'));
  t.after(async () => {
    const actual = await realpath(root),
      base = await realpath(os.tmpdir());
    if (!actual.startsWith(base + path.sep + 'scope2patch-test-'))
      throw new Error('Refusing unexpected cleanup target');
    await rm(actual, { recursive: true, force: true });
  });
  return root;
}
export const validReport = () => ({
  version: 1,
  title: 'Synthetic test report',
  findings: [
    {
      id: 'S2P-1',
      title: 'Test case',
      severity: 'high',
      status: 'suspected',
      summary: 'A hypothesis, with no claim of confirmation.',
      evidence: [],
    },
  ],
  coverage: [{ area: 'Ownership', status: 'untested', detail: 'Synthetic fixture' }],
});
