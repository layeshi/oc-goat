import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApiHandler } from './api.mjs';
import { createLoginRateLimiter } from './auth.mjs';
import { createDatabase } from './db.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(__dirname, '..');

function injectPlatformAssets(rawHtml) {
  let out = rawHtml;
  const cssTag = '  <link rel="stylesheet" href="/web/platform.css">\n  <link rel="stylesheet" href="/web/agents.css">\n</head>';
  const jsTag = '  <script src="/web/platform.js" defer></script>\n  <script src="/web/agents.js" defer></script>\n</body>';

  if (out.includes('</head>')) {
    out = out.replace('</head>', cssTag);
  }
  if (out.includes('</body>')) {
    out = out.replace('</body>', jsTag);
  }
  return out;
}

/**
 * Create HTTP server + SQLite database instance.
 */
export function createAppServer({
  dbPath,
  host = '127.0.0.1',
  port = 3000,
  adminPassword,
  rootDir = DEFAULT_ROOT,
  rateLimiterOptions,
} = {}) {
  const resolvedDbPath =
    dbPath || process.env.PERIGEE_DB_PATH || path.join(rootDir, 'data', 'perigee.db');
  const { db, bootstrapInfo } = createDatabase(resolvedDbPath, { adminPassword });
  const rateLimiter = createLoginRateLimiter(rateLimiterOptions);
  const apiHandler = createApiHandler({ db, dbPath: resolvedDbPath, rateLimiter });

  const htmlPath = path.join(rootDir, '3d.html');
  const webCssPath = path.join(rootDir, 'web', 'platform.css');
  const webJsPath = path.join(rootDir, 'web', 'platform.js');

  let cachedHtmlMtime = -1;
  let cachedRawHtml = '';
  let cachedInjectedHtml = '';

  function getHtmlViews() {
    const stat = fs.statSync(htmlPath);
    if (stat.mtimeMs !== cachedHtmlMtime) {
      cachedRawHtml = fs.readFileSync(htmlPath, 'utf8');
      cachedInjectedHtml = injectPlatformAssets(cachedRawHtml);
      cachedHtmlMtime = stat.mtimeMs;
    }
    return { raw: cachedRawHtml, injected: cachedInjectedHtml };
  }

  function serveStaticFile(res, filePath, contentType) {
    if (!fs.existsSync(filePath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const content = fs.readFileSync(filePath, 'utf8');
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
    });
    res.end(content);
  }

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = reqUrl.pathname;
    const method = (req.method || 'GET').toUpperCase();

    if (pathname.startsWith('/api/')) {
      await apiHandler(req, res, reqUrl);
      return;
    }

    if (method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
      try {
        const { injected } = getHtmlViews();
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache',
        });
        res.end(injected);
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(`Failed to load 3d.html: ${err.message}`);
      }
      return;
    }

    if (method === 'GET' && (pathname === '/3d.html' || pathname === '/standalone')) {
      try {
        const { raw } = getHtmlViews();
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache',
        });
        res.end(raw);
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(`Failed to load 3d.html: ${err.message}`);
      }
      return;
    }

    if (method === 'GET' && ['/web/agents.css', '/web/agents.js'].includes(pathname)) {
      const mime = pathname.endsWith('.js') ? 'application/javascript' : 'text/css';
      serveStaticFile(res, path.join(rootDir, pathname), mime + '; charset=utf-8');
      return;
    }

    if (method === 'GET' && pathname === '/web/platform.css') {
      serveStaticFile(res, webCssPath, 'text/css; charset=utf-8');
      return;
    }

    if (method === 'GET' && pathname === '/web/platform.js') {
      serveStaticFile(res, webJsPath, 'application/javascript; charset=utf-8');
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
  });

  function start() {
    return new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, host, () => {
        server.off('error', reject);
        const addr = server.address();
        resolve({
          host: addr.address,
          port: addr.port,
          url: `http://127.0.0.1:${addr.port}`,
        });
      });
    });
  }

  function close() {
    return new Promise((resolve) => {
      server.close(() => {
        try {
          apiHandler.close();
          db.close();
        } catch {
          // ignore if already closed
        }
        resolve();
      });
    });
  }

  return {
    server,
    db,
    dbPath: resolvedDbPath,
    bootstrapInfo,
    rateLimiter,
    start,
    close,
  };
}

function listLanUrls(port) {
  const ifaces = os.networkInterfaces();
  const urls = [];
  for (const entries of Object.values(ifaces)) {
    for (const item of entries || []) {
      if (item.family === 'IPv4' && !item.internal) {
        urls.push(`http://${item.address}:${port}`);
      }
    }
  }
  return urls;
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const host = process.env.HOST || '0.0.0.0';
  const port = Number(process.env.PORT || 3000);
  const app = createAppServer({ host, port });

  app
    .start()
    .then(({ port: boundPort }) => {
      console.log('');
      console.log('=== 近地点 · 轨道机动实训平台服务已启动 ===');
      console.log(`本机访问（平台版）: http://localhost:${boundPort}`);
      for (const lan of listLanUrls(boundPort)) {
        console.log(`局域网访问        : ${lan}`);
      }
      console.log(`纯单机版保留入口  : http://localhost:${boundPort}/3d.html`);
      console.log(`SQLite 数据库路径 : ${app.dbPath}`);
      if (app.bootstrapInfo.created) {
        console.log('----------------------------------------------');
        console.log('首次空库已自动创建初始教员账号：');
        console.log(`  账号: ${app.bootstrapInfo.username}`);
        console.log(`  密码: ${app.bootstrapInfo.initialPassword}`);
        console.log('  注意: 首次登录后系统将强制要求修改初始密码！');
      }
      console.log('==============================================');
      console.log('');
    })
    .catch((err) => {
      console.error('[server] 启动失败:', err);
      process.exit(1);
    });

  const shutdown = async () => {
    await app.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
