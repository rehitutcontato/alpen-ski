import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const gameDir = path.join(rootDir, 'game-web');
const desktopDir = path.join(rootDir, 'desktop');
const rendererDir = path.join(desktopDir, 'renderer');
const desktopDistDir = path.join(desktopDir, 'dist');

const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';

function run(cmd, args, cwd, label, allowFail = false) {
  console.log(`\n[build-desktop] ${label}...`);
  const result = spawnSync(cmd, args, {
    cwd,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: {
      ...process.env,
      CSC_IDENTITY_AUTO_DISCOVERY: 'false',
    },
  });
  if (result.error) {
    if (allowFail) return 1;
    throw result.error;
  }
  if (result.status !== 0) {
    if (allowFail) return result.status ?? 1;
    throw new Error(`${label} failed with exit code ${result.status}`);
  }
  return 0;
}

function main() {
  if (!fs.existsSync(path.join(gameDir, 'node_modules'))) {
    run(npmCmd, ['install'], gameDir, 'Installing game-web dependencies');
  }
  run(npmCmd, ['run', 'build'], gameDir, 'Building game-web');

  const gameDist = path.join(gameDir, 'dist');
  if (!fs.existsSync(gameDist)) {
    throw new Error(`Missing game-web build output: ${gameDist}`);
  }

  console.log(`\n[build-desktop] Syncing ${gameDist} -> ${rendererDir}`);
  fs.rmSync(rendererDir, { recursive: true, force: true });
  fs.mkdirSync(rendererDir, { recursive: true });
  fs.cpSync(gameDist, rendererDir, { recursive: true });

  if (!fs.existsSync(path.join(desktopDir, 'node_modules'))) {
    run(npmCmd, ['install'], desktopDir, 'Installing desktop dependencies');
  }

  fs.rmSync(desktopDistDir, { recursive: true, force: true });

  const portableStatus = run(
    npxCmd,
    ['electron-builder', '--win', 'portable', '--x64'],
    desktopDir,
    'Packaging Windows portable executable',
    true
  );

  if (portableStatus === 0) {
    console.log('\n[build-desktop] Portable .exe build succeeded.');
    return;
  }

  console.warn('\n[build-desktop] Portable .exe failed; falling back to --dir + ZIP archive...');
  fs.rmSync(desktopDistDir, { recursive: true, force: true });
  run(npxCmd, ['electron-builder', '--win', 'dir', '--x64'], desktopDir, 'Packaging unpacked Windows directory');

  const unpackedDir = path.join(desktopDistDir, 'win-unpacked');
  if (!fs.existsSync(unpackedDir)) {
    throw new Error(`Fallback win-unpacked directory missing at ${unpackedDir}`);
  }

  const zipPath = path.join(desktopDistDir, 'ALPEN-Windows-Portable.zip');
  if (process.platform === 'win32') {
    run(
      'powershell',
      ['-NoProfile', '-Command', `Compress-Archive -Path '${unpackedDir}\\*' -DestinationPath '${zipPath}' -Force`],
      desktopDir,
      'Creating ALPEN-Windows-Portable.zip fallback bundle'
    );
  } else {
    run('zip', ['-r', zipPath, '.'], unpackedDir, 'Creating ALPEN-Windows-Portable.zip fallback bundle');
  }

  console.log(`[build-desktop] Fallback ZIP bundle created at ${zipPath}`);
}

main();
