import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.exe': 'application/vnd.microsoft.portable-executable',
  '.zip': 'application/zip',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function getMimeType(filePath) {
  return MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
}

function resolveSafePath(urlPathname) {
  const decoded = decodeURIComponent(urlPathname);
  const normalized = path.posix.normalize(decoded);
  const rel = normalized.replace(/^\/+/, '');
  const candidate = path.resolve(distDir, rel);
  if (candidate !== distDir && !candidate.startsWith(`${distDir}${path.sep}`)) {
    return null;
  }
  return candidate;
}

function serveFile(req, res, filePath) {
  const stat = fs.statSync(filePath);
  const contentType = getMimeType(filePath);
  const baseHeaders = {
    'Content-Type': contentType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-cache',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  };

  if (path.extname(filePath).toLowerCase() === '.exe' || path.extname(filePath).toLowerCase() === '.zip') {
    baseHeaders['Content-Disposition'] = `attachment; filename="${path.basename(filePath)}"`;
  }

  const rangeHeader = req.headers.range;
  if (rangeHeader && /^bytes=\d*-\d*$/.test(rangeHeader)) {
    const [startRaw, endRaw] = rangeHeader.replace('bytes=', '').split('-');
    const start = startRaw ? Number(startRaw) : 0;
    const end = endRaw ? Math.min(Number(endRaw), stat.size - 1) : stat.size - 1;
    if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= stat.size) {
      res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
      res.end();
      return;
    }
    res.writeHead(206, {
      ...baseHeaders,
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Content-Length': end - start + 1,
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath, { start, end }).pipe(res);
    return;
  }

  res.writeHead(200, {
    ...baseHeaders,
    'Content-Length': stat.size,
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(filePath).pipe(res);
}

function send404(res) {
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('404 Not Found');
}

if (!fs.existsSync(distDir)) {
  console.error(`[serve-dist] Missing ${distDir}. Run "npm run build" first.`);
  process.exit(1);
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = reqUrl.pathname;

  if (pathname === '/play') {
    res.writeHead(301, { Location: `/play/${reqUrl.search}` });
    res.end();
    return;
  }

  const safePath = resolveSafePath(pathname);
  if (!safePath) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('403 Forbidden');
    return;
  }

  let targetFile = safePath;
  if (fs.existsSync(targetFile) && fs.statSync(targetFile).isDirectory()) {
    targetFile = path.join(targetFile, 'index.html');
  }

  if (fs.existsSync(targetFile) && fs.statSync(targetFile).isFile()) {
    serveFile(req, res, targetFile);
    return;
  }

  // Missing explicit static asset (e.g. .glb, .mp3, .png, .exe, .json) must return 404
  if (path.posix.extname(pathname)) {
    send404(res);
    return;
  }

  if (pathname.startsWith('/downloads/')) {
    send404(res);
    return;
  }

  if (pathname.startsWith('/play/')) {
    const playFallback = path.join(distDir, 'play', 'index.html');
    if (fs.existsSync(playFallback)) {
      serveFile(req, res, playFallback);
      return;
    }
    send404(res);
    return;
  }

  const rootFallback = path.join(distDir, 'index.html');
  if (fs.existsSync(rootFallback)) {
    serveFile(req, res, rootFallback);
    return;
  }

  send404(res);
});

server.listen(port, host, () => {
  console.log(`[serve-dist] Serving ${distDir} at http://${host}:${port}`);
});

function shutdown(signal) {
  console.log(`\n[serve-dist] Received ${signal}, shutting down...`);
  server.close(() => {
    process.exit(0);
  });
  server.closeAllConnections?.();
  setTimeout(() => process.exit(0), 2000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
