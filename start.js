
/**
 * Nexus — Combined Application Launcher
 *
 * Starts:
 * 1. Dashboard API
 * 2. Discord Bot
 *
 * Both run inside the same FadeHost app.
 */

import { spawn } from 'node:child_process';

const processes = [];
let shuttingDown = false;

function launch(name, file) {
  console.log(`[Nexus] Starting ${name}...`);

  const child = spawn(
    process.execPath,
    [file],
    {
      cwd: process.cwd(),
      env: process.env,
      stdio: 'inherit',
    }
  );

  processes.push({ name, child });

  child.on('error', (error) => {
    console.error(`[Nexus] ${name} failed:`, error);
    shutdown(1);
  });

  child.on('exit', (code, signal) => {
    console.log(
      `[Nexus] ${name} exited. Code: ${code}, Signal: ${signal}`
    );

    if (!shuttingDown) {
      shutdown(code === 0 ? 1 : code ?? 1);
    }
  });

  return child;
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return;

  shuttingDown = true;

  console.log('[Nexus] Shutting down all processes...');

  for (const { child } of processes) {
    if (child.exitCode === null && !child.killed) {
      child.kill('SIGTERM');
    }
  }

  process.exitCode = exitCode;
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

console.log('================================');
console.log('       NEXUS APPLICATION');
console.log('================================');

launch('Dashboard API', 'dashboard/api/server.js');
launch('Discord Bot', 'bot/index.js');
