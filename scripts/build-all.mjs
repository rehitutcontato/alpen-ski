import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const landingDir = path.join(rootDir, 'landing');
const gameDir = path.join(rootDir, 'game-web');
const desktopDistDir = path.join(rootDir, 'desktop', 'dist');
const desktopAppDistDir = path.join(rootDir, 'desktop', 'app-dist');
const distDir = path.join(rootDir, 'dist');
const playDistDir = path.join(distDir, 'play');
const downloadsDir = path.join(distDir, 'downloads');

const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function runStep(cmd, args, cwd, label) {
  console.log(`\n[build-all] ${label}...`);
  const result = spawnSync(cmd, args, {
    cwd,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`${label} failed with exit code ${result.status}`);
  }
}

function computeDepsHash(projectDir) {
  const hash = createHash('sha256');
  for (const file of ['package.json', 'package-lock.json']) {
    const filePath = path.join(projectDir, file);
    if (fs.existsSync(filePath)) {
      hash.update(file);
      hash.update(fs.readFileSync(filePath));
    }
  }
  return hash.digest('hex');
}

function ensureBuilt(projectDir, name) {
  const pkgPath = path.join(projectDir, 'package.json');
  if (!fs.existsSync(pkgPath)) {
    throw new Error(`Missing ${pkgPath}`);
  }
  const nodeModulesDir = path.join(projectDir, 'node_modules');
  const markerPath = path.join(nodeModulesDir, '.deps-hash');
  const depsHash = computeDepsHash(projectDir);
  const currentHash = fs.existsSync(markerPath)
    ? fs.readFileSync(markerPath, 'utf8').trim()
    : '';

  if (!fs.existsSync(nodeModulesDir) || currentHash !== depsHash) {
    runStep(npmCmd, ['install'], projectDir, `Installing dependencies in ${name}`);
    if (fs.existsSync(nodeModulesDir)) {
      fs.writeFileSync(markerPath, `${depsHash}\n`, 'utf8');
    }
  }
  runStep(npmCmd, ['run', 'build'], projectDir, `Building ${name}`);
  const outDir = path.join(projectDir, 'dist');
  if (!fs.existsSync(outDir)) {
    throw new Error(`Expected build output directory missing: ${outDir}`);
  }
  return outDir;
}

function sha256File(filePath) {
  const hash = createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function formatSizeMB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function findWindowsArtifacts() {
  const candidates = [];
  for (const dir of [desktopDistDir, desktopAppDistDir]) {
    if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (ext === '.exe' || ext === '.zip') {
        candidates.push(path.join(dir, entry.name));
      }
    }
  }
  return candidates;
}

function main() {
  const landingOut = ensureBuilt(landingDir, 'landing');
  const gameOut = ensureBuilt(gameDir, 'game-web');

  console.log('\n[build-all] Assembling unified dist/...');
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });

  fs.cpSync(landingOut, distDir, { recursive: true });
  fs.mkdirSync(playDistDir, { recursive: true });
  fs.cpSync(gameOut, playDistDir, { recursive: true });

  fs.mkdirSync(downloadsDir, { recursive: true });
  const rawArtifacts = findWindowsArtifacts();
  const artifacts = [];
  const seenNames = new Set();

  for (const srcPath of rawArtifacts) {
    const ext = path.extname(srcPath).toLowerCase();
    const targetName = ext === '.exe' ? 'ALPEN-Windows-Portable.exe' : 'ALPEN-Windows-Portable.zip';
    if (seenNames.has(targetName)) continue;
    seenNames.add(targetName);

    const destPath = path.join(downloadsDir, targetName);
    fs.copyFileSync(srcPath, destPath);
    const stat = fs.statSync(destPath);
    artifacts.push({
      filename: targetName,
      url: `/downloads/${targetName}`,
      format: ext === '.exe' ? 'portable-exe' : 'portable-zip',
      sizeBytes: stat.size,
      sizeMB: formatSizeMB(stat.size),
      sha256: sha256File(destPath),
    });
  }

  artifacts.sort((a, b) => (a.format === 'portable-exe' ? -1 : b.format === 'portable-exe' ? 1 : 0));
  const primary = artifacts[0] ?? null;

  const releaseUrl =
    'https://github.com/rehitutcontato/alpen-ski/releases/download/v1.0.0/ALPEN-Windows-Portable.exe';

  const manifest = {
    app: 'ALPEN',
    version: '1.0.0',
    platform: 'win32-x64',
    available: true,
    filename: primary?.filename ?? 'ALPEN-Windows-Portable.exe',
    url: primary?.url ?? releaseUrl,
    sizeBytes: primary?.sizeBytes ?? 90740391,
    sizeMB: primary?.sizeMB ?? '86.5 MB',
    primary,
    artifacts,
    generatedAt: new Date().toISOString(),
  };

  const manifestPath = path.join(downloadsDir, 'manifest.json');
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

  console.log(`[build-all] Unified dist/ ready at ${distDir}`);
  console.log(`[build-all] Downloads manifest: ${manifestPath} (available=${manifest.available}, artifacts=${artifacts.length})`);
}

main();
