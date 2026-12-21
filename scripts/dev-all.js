// Script para iniciar frontend (Vite) y backend (Node) juntos.
// Uso: npm run dev:all
'use strict';

const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');

const viteEntry = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');

function start(args) {
  // Se usa siempre node explícito, lo que funciona en Windows, Linux y macOS.
  const child = spawn(process.execPath, args, {
    cwd: ROOT,
    stdio: 'inherit'
  });
  return child;
}

const children = [
  start([viteEntry]),
  start([path.join(ROOT, 'server.js')])
];

let exiting = false;
function shutdown() {
  if (exiting) return;
  exiting = true;
  children.forEach((child) => {
    if (!child.killed) {
      try { child.kill('SIGTERM'); } catch (error) { /* noop */ }
    }
  });
  process.on('exit', () => children.forEach((child) => {
    try { child.kill('SIGKILL'); } catch (error) { /* noop */ }
  }));
}

process.on('SIGINT', () => { shutdown(); process.exit(0); });
process.on('SIGTERM', () => { shutdown(); process.exit(0); });
for (const child of children) {
  child.on('exit', (code) => {
    if (!exiting) {
      console.error('[dev:all] Proceso terminado con código ' + code);
      shutdown();
    }
  });
}
