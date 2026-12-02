#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { clients, mcpConfiguration } from '../src/clients.mjs';
import { installSkills } from '../src/install.mjs';
import { parseArgs, options, runCore } from '../skills/scope2patch/scripts/lib/runner.mjs';
import { createText } from '../skills/scope2patch/scripts/lib/io.mjs';
const help =
  'Scope2Patch 0.1.0 — evidence-first security workflow\n\n' +
  '  clients\n  install --client codex,claude-code --root /project [--dry-run]\n  install --all --root /project [--dry-run]\n  mcp-config --client claude-desktop --workspace /project [--out config.json]\n  mcp --workspace /project\n  scope --origin http://127.0.0.1:3000 --out .scope2patch/scope.json\n  plan --scope .scope2patch/scope.json [--modules authorization,input]\n  inspect [--root /project]\n  check-authz --scope scope.json --url URL --owner-env OWNER_TOKEN --other-env OTHER_TOKEN --marker S2P_CANARY_invoice_alice [--out check.json]\n  report --input findings.json --out report\n  demo [--out /new/demo-directory]\n  doctor\n\nNo npm publication is required: clone the repository, npm ci, then run this CLI.\n';
try {
  const [command, ...rest] = process.argv.slice(2),
    args = parseArgs(rest);
  let result;
  if (!command || ['help', '--help', '-h'].includes(command)) {
    console.log(help);
  } else if (command === '--version') {
    console.log('0.1.0');
  } else if (command === 'clients') {
    options(args, []);
    result = clients.map((c) => ({
      ...c,
      validation: 'Installer/configuration tests only; not exercised in the actual client',
    }));
  } else if (command === 'doctor') {
    options(args, []);
    result = {
      version: '0.1.0',
      node: process.version,
      nodeSupported: Number(process.versions.node.split('.')[0]) >= 22,
      platform: process.platform,
      skillAdapters: clients.filter((c) => c.skill).length,
      mcpAdapters: clients.filter((c) => c.mcp).length,
      capabilities: {
        nativeSkill: 'host agent runs review and patches',
        mcp: 'six scoped workflow tools; no general shell or browser',
        runtimeCheck: 'two-account synthetic-marker GET check',
        repositoryInspection: 'bounded hypotheses; no advisory lookup',
      },
    };
  } else if (command === 'install') {
    options(args, ['client', 'all', 'root', 'dry-run']);
    if (Boolean(args.client) === Boolean(args.all)) throw new Error('Choose --client or --all');
    result = await installSkills({
      root: args.root,
      selected: args.client?.split(','),
      all: !!args.all,
      dryRun: !!args['dry-run'],
    });
  } else if (command === 'mcp-config') {
    options(args, ['client', 'workspace', 'out'], ['client', 'workspace']);
    const { realpath } = await import('node:fs/promises');
    const config = mcpConfiguration(args.client, {
      node: process.execPath,
      entry: fileURLToPath(import.meta.url),
      workspace: await realpath(args.workspace),
    });
    if (args.out) {
      await createText(args.out, config);
      result = {
        file: path.resolve(args.out),
        note: 'Merge this fragment into the client configuration; keep existing entries.',
      };
    } else console.log(config.trimEnd());
  } else if (command === 'mcp') {
    options(args, ['workspace'], ['workspace']);
    const { startMcp } = await import('../src/mcp.mjs');
    await startMcp(args.workspace);
  } else if (command === 'demo') {
    options(args, ['out']);
    const { runDemo } = await import('../src/demo.mjs');
    result = await runDemo(args.out);
  } else result = await runCore(command, args);
  if (result !== undefined) console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error('Scope2Patch: ' + error.message);
  process.exitCode = 1;
}
