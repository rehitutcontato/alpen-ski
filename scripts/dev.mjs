import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const targets = [
  { name: 'landing', dir: path.join(rootDir, 'landing') },
  { name: 'game-web', dir: path.join(rootDir, 'game-web') },
].filter((t) => fs.existsSync(path.join(t.dir, 'package.json')));

if (targets.length === 0) {
  console.error('[dev] No landing/ or game-web/ projects found yet.');
  process.exit(1);
}

const children = [];

for (const target of targets) {
  console.log(`[dev] Starting ${target.name} dev server...`);
  const child = spawn(npmCmd, ['run', 'dev'], {
    cwd: target.dir,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  children.push(child);
}

function shutdown() {
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGINT');
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
