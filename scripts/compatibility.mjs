import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import * as prettier from 'prettier';
import { fileURLToPath } from 'node:url';
const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const { clients } = await import(new URL('../src/clients.mjs', import.meta.url));
const lines = [
  '# Agent compatibility matrix',
  '',
  'This table is generated from src/clients.mjs. It records adapter coverage, not manual client testing.',
  '',
  '| Client | Native skill path | MCP config | Setup location |',
  '| --- | --- | --- | --- |',
];
for (const c of clients) {
  lines.push(
    [
      '|',
      c.id,
      '|',
      c.skill ? c.skill + '/scope2patch' : '—',
      '|',
      c.mcp || '—',
      '|',
      c.config || '—',
      '|',
    ].join(' '),
  );
}
lines.push(
  '',
  'See the client setup guide in MCP.md. Official docs are linked from src/clients.mjs.',
  '',
);
const output = path.join(root, 'docs/COMPATIBILITY-GENERATED.md');
const config = await prettier.resolveConfig(output);
await writeFile(output, await prettier.format(lines.join('\n'), { ...config, filepath: output }));
console.log('Generated docs/COMPATIBILITY-GENERATED.md');
