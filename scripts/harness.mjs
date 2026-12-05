import { spawnSync } from 'node:child_process';

const packageManager = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
const checks = ['map:build', 'typecheck', 'check-arch', 'test'];
let failed = false;

for (const check of checks) {
  console.log(`\n> pnpm ${check}`);
  const result = spawnSync(packageManager, [check], { stdio: 'inherit' });

  if (result.error) {
    console.error(`Could not start pnpm ${check}: ${result.error.message}`);
    failed = true;
  } else if (result.status !== 0) {
    console.error(`pnpm ${check} failed with status ${result.status ?? 'unknown'}.`);
    failed = true;
  }
}

process.exitCode = failed ? 1 : 0;