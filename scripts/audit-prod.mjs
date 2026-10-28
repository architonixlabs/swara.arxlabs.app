import { spawnSync } from 'node:child_process';

// Corporate/local proxy roots commonly live in the OS trust store rather than Node's bundled
// store. Node 24 can include those roots without weakening TLS verification.
const onWindows = process.platform === 'win32';
const command = onWindows ? 'cmd.exe' : 'pnpm';
const args = onWindows
  ? ['/d', '/s', '/c', 'pnpm audit --prod --audit-level moderate']
  : ['audit', '--prod', '--audit-level', 'moderate'];
const result = spawnSync(command, args, {
  stdio: 'inherit',
  env: { ...process.env, NODE_USE_SYSTEM_CA: '1' },
});

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
