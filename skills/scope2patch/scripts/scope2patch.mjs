#!/usr/bin/env node
import { parseArgs, runCore } from './lib/runner.mjs';
try {
  const [command, ...rest] = process.argv.slice(2);
  if (!command || command === 'help' || command === '--help')
    console.log(
      'Scope2Patch skill helpers: scope, plan, inspect, check-authz, report. See SKILL.md for arguments.',
    );
  else console.log(JSON.stringify(await runCore(command, parseArgs(rest)), null, 2));
} catch (error) {
  console.error('Scope2Patch: ' + error.message);
  process.exitCode = 1;
}
