// OLLAMA ANDRÉS + servidor local de CommerceFlow
// Node.js nativo: API de chat con catálogo real, Ollama local, streaming NDJSON
// y entrega de la aplicación Vue 3 compilada (dist/) junto con archivos legacy
// necesarios para la suite de pruebas (tests/index.html y src/js/).
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const engine = require('./server/catalog-engine');
const { createOllamaClient } = require('./server/ollama-client');

const ROOT = __dirname;
const DIST_DIR = path.join(ROOT, 'dist');
const HOST = process.env.HOST || '0.0.0.0';
const PORT = Number(process.env.PORT) || 8080;
const OLLAMA_URL = (process.env.OLLAMA_URL || 'http://127.0.0.1:11434').replace(/\/+$/, '');
// Modelo local solicitado para OLLAMA ANDRÉS. Se mantiene qwen2.5:3b (más ligero
// y rápido que qwen2.5-coder:7b) salvo que se defina OLLAMA_MODEL.
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'qwen-coder-andres:latest';
const OLLAMA_TIMEOUT_MS = Number(process.env.OLLAMA_TIMEOUT_MS) || 45000;
const OLLAMA_MAX_CONCURRENT = Number(process.env.OLLAMA_MAX_CONCURRENT) || 2;
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const MAX_HISTORY_MESSAGES = 8;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
};

const SPA_ROUTES = new Set([
  '/', '/index.html',
  '/catalog', '/catalog.html',
  '/product', '/product.html',
  '/cart', '/cart.html',
  '/checkout', '/checkout.html',
  '/auth', '/auth.html',
  '/dashboard', '/dashboard.html'
]);

const LEGACY_PREFIXES = [
  '/tests/',
  '/src/js/',
  '/src/css/',
  '/assets/',
  '/mock-data/',
  '/docs/',
  '/image/',
  '/legacy/'
];

const ollama = createOllamaClient({
  baseUrl: OLLAMA_URL,
  model: OLLAMA_MODEL,
  timeoutMs: OLLAMA_TIMEOUT_MS,
  maxConcurrent: OLLAMA_MAX_CONCURRENT,
  maxQueue: 8,
  cacheTtlMs: 10 * 60 * 1000,
  cacheMax: 60
});

function httpError(status, message, extra) {
  const error = new Error(message);
  error.status = status;
  if (extra && typeof extra === 'object') Object.assign(error, extra);
  return error;
}

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
  res.setHeader('Access-Control-Max-Age', '600');
}

function sendJson(res, status, payload) {
  if (res.writableEnded) return;
  const body = JSON.stringify(payload);
  setCorsHeaders(res);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let settled = false;
    const chunks = [];

    const fail = (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    };

    req.on('data', (chunk) => {
      if (settled) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        fail(httpError(413, 'La solicitud es demasiado grande.'));
        req.resume();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      if (size === 0) {
        reject(httpError(400, 'El cuerpo de la solicitud está vacío.'));
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch (error) {
        reject(httpError(400, 'El cuerpo de la solicitud no es un JSON válido.'));
      }
    });

    req.on('error', () => {
      fail(httpError(400, 'No se pudo leer la solicitud.'));
    });
  });
}

let fallbackCatalog = null;

// Respaldo para peticiones directas a la API sin catálogo del cliente.
// products.js usa un generador con semilla fija, por lo que este catálogo
// coincide con el que muestra la tienda en el navegador.
function getFallbackCatalog() {
  if (fallbackCatalog) return fallbackCatalog;
  try {
    const productsSource = fs.readFileSync(path.join(ROOT, 'src', 'js', 'products.js'), 'utf8');
    const sandbox = {
      window: {},
      console: { log() {}, warn() {}, error() {} }
    };
    vm.createContext(sandbox);
    vm.runInContext(productsSource, sandbox, { timeout: 3000 });
    const raw = Array.isArray(sandbox.window.PRODUCTS_DB) ? sandbox.window.PRODUCTS_DB : [];
    fallbackCatalog = engine.sanitizeProducts(raw.map((product) => ({
      id: product.id,
      title: product.title,
      brand: product.brand,
      category: product.category,
      categoryLabel: typeof sandbox.window.getCategoryLabel === 'function'
        ? sandbox.window.getCategoryLabel(product.category)
        : (engine.CATEGORY_LABELS[product.category] || product.category),
      price: product.price,
      oldPrice: product.oldPrice,
      rating: product.rating,
      stock: product.stock,
      specs: product.specs,
      image: product.image,
      description: product.description
    })));
  } catch (error) {
    console.error('[OLLAMA ANDRÉS] No se pudo cargar el catálogo de respaldo:', error.message);
    fallbackCatalog = [];
  }
  return fallbackCatalog;
}

function writeNdjsonLine(res, payload) {
  if (res.writableEnded || res.destroyed) return;
  try {
    res.write(JSON.stringify(payload) + '\n');
  } catch (error) {
    // El cliente cerró la conexión; el AbortController detendrá la petición.
  }
}

// Carga el modelo en Ollama una sola vez al arrancar. El modelo permanece
// en memoria gracias a keep_alive, así que los siguientes mensajes no
// vuelven a cargarlo ni añaden latencia.
function primeOllamaModel() {
  fetch(OLLAMA_URL + '/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      messages: [{ role: 'user', content: ' ' }],
      stream: false,
      // Mantiene el modelo cargado en memoria para evitar recargas lentas.
      keep_alive: '30m',
      options: { temperature: 0 }
    })
  }).catch(() => { /* se ignora: el modelo se carga con la primera petición real */ });
}

function attachClientAbort(res) {
  const controller = new AbortController();
  const onClose = () => {
    if (!res.writableEnded) controller.abort();
  };
  res.on('close', onClose);
  return {
    signal: controller.signal,
    cleanup: () => res.removeListener('close', onClose)
  };
}

async function handleChat(req, res) {
  const clientAbort = attachClientAbort(res);
  try {
    const body = await readJsonBody(req);
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (!message) {
      sendJson(res, 400, { error: 'El mensaje no puede estar vacío.', code: 'EMPTY_MESSAGE' });
      return;
    }
    if (message.length > 4000) {
      sendJson(res, 400, { error: 'El mensaje es demasiado largo (máximo 4000 caracteres).', code: 'MESSAGE_TOO_LONG' });
      return;
    }

    const history = engine.sanitizeHistory(body.history, MAX_HISTORY_MESSAGES);
    const clientProducts = engine.sanitizeProducts(body.products);
    const catalog = clientProducts.length > 0 ? clientProducts : getFallbackCatalog();

    if (catalog.length === 0) {
      throw httpError(503, 'No hay catálogo de productos disponible para OLLAMA ANDRÉS.', { code: 'NO_CATALOG' });
    }

    const { analysis } = engine.analyzeMessage(message, catalog, history);
    const startedAt = Date.now();

    // 1. Consultas de tienda: respuesta determinista e inmediata con el
    // catálogo real. No depende de la velocidad de generación de Ollama.
    if (analysis.storeIntent) {
      const selection = engine.selectProducts(catalog, analysis);
      const answer = engine.buildCatalogAnswer(catalog, analysis, selection);
      sendJson(res, 200, {
        reply: answer.reply,
        model: OLLAMA_MODEL,
        engine: 'catalog',
        products: answer.products,
        meta: Object.assign({}, answer.meta, {
          timingMs: Date.now() - startedAt,
          inheritedContext: analysis.inherited
        })
      });
      return;
    }

    // 2. Preguntas generales: Ollama local. Se usa streaming NDJSON cuando el
    // cliente lo solicita para mostrar la respuesta mientras se genera.
    const messages = [
      { role: 'system', content: engine.buildGeneralSystemPrompt() },
      ...history,
      { role: 'user', content: message }
    ];
    const wantsStream = body.stream === true;

    if (wantsStream) {
      setCorsHeaders(res);
      res.writeHead(200, {
        'Content-Type': 'application/x-ndjson; charset=utf-8',
        'Cache-Control': 'no-store, no-transform',
        'X-Accel-Buffering': 'no'
      });
      if (typeof res.flushHeaders === 'function') res.flushHeaders();
      writeNdjsonLine(res, { type: 'meta', engine: 'ollama', model: OLLAMA_MODEL });

      try {
        const reply = await ollama.chat(messages, {
          stream: true,
          signal: clientAbort.signal,
          temperature: 0.3,
          numPredict: 160,
          onToken: (token) => writeNdjsonLine(res, { type: 'token', content: token })
        });
        writeNdjsonLine(res, {
          type: 'done',
          reply: reply,
          engine: 'ollama',
          model: OLLAMA_MODEL,
          timingMs: Date.now() - startedAt
        });
      } catch (error) {
        const status = error && Number.isInteger(error.status) ? error.status : 500;
        const messageText = error && error.message ? error.message : 'Error interno del servidor local de OLLAMA ANDRÉS.';
        if (status >= 500) console.error('[OLLAMA ANDRÉS] Error en streaming de /api/chat:', messageText);
        writeNdjsonLine(res, {
          type: 'error',
          error: messageText,
          code: (error && error.code) || 'STREAM_ERROR',
          status: status
        });
      } finally {
        if (!res.writableEnded) res.end();
      }
      return;
    }

    const reply = await ollama.chat(messages, {
      stream: false,
      signal: clientAbort.signal,
      temperature: 0.3,
      numPredict: 160
    });
    sendJson(res, 200, {
      reply: reply,
      model: OLLAMA_MODEL,
      engine: 'ollama',
      meta: { timingMs: Date.now() - startedAt }
    });
  } catch (error) {
    const status = error && Number.isInteger(error.status) ? error.status : 500;
    const message = error && error.message ? error.message : 'Error interno del servidor local de OLLAMA ANDRÉS.';
    if (status >= 500) console.error('[OLLAMA ANDRÉS] Error en /api/chat:', message);
    if (!res.headersSent) {
      const payload = { error: message, code: (error && error.code) || 'CHAT_ERROR' };
      if (error && error.retryAfter) payload.retryAfter = error.retryAfter;
      sendJson(res, status, payload);
    } else if (!res.writableEnded) {
      res.end();
    }
  } finally {
    clientAbort.cleanup();
  }
}

async function handleHealth(req, res) {
  const health = await ollama.health();
  const payload = Object.assign({}, health, {
    server: 'online',
    engine: 'catalog+ollama',
    fallbackCatalogSize: getFallbackCatalog().length,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString()
  });
  sendJson(res, payload.ok ? 200 : 503, payload);
}

function handleCatalog(req, res) {
  const products = getFallbackCatalog().map(engine.toPublicProduct);
  sendJson(res, 200, { products: products, total: products.length });
}

function resolveInside(baseDir, urlPath) {
  const relative = String(urlPath || '').replace(/^\/+/, '');
  if (!relative || relative.includes('\0')) return null;
  const candidate = path.resolve(baseDir, relative);
  if (candidate !== baseDir && !candidate.startsWith(baseDir + path.sep)) return null;
  return candidate;
}

async function serveFile(req, res, filePath, cacheControl) {
  let stats;
  try {
    stats = await fs.promises.stat(filePath);
  } catch (error) {
    return false;
  }
  if (!stats.isFile()) return false;

  const extension = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[extension] || 'application/octet-stream',
    'Content-Length': stats.size,
    'Cache-Control': cacheControl || 'no-cache',
    'X-Content-Type-Options': 'nosniff'
  });
  if (req.method === 'HEAD') {
    res.end();
    return true;
  }

  await new Promise((resolve) => {
    const stream = fs.createReadStream(filePath);
    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      resolve();
    };
    stream.on('error', () => {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      }
      if (!res.writableEnded) res.end('Error al leer el archivo');
      done();
    });
    res.on('finish', done);
    res.on('close', done);
    stream.pipe(res);
  });
  return true;
}

function sendPlain(res, status, text) {
  if (res.writableEnded) return;
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(text);
}

function wantsHtml(req) {
  return String(req.headers.accept || '').includes('text/html');
}

async function serveStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendPlain(res, 405, 'Método no permitido');
    return;
  }

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch (error) {
    sendPlain(res, 400, 'Ruta no válida');
    return;
  }
  if (decodedPath.includes('\0') || decodedPath.includes('\\')) {
    sendPlain(res, 400, 'Ruta no válida');
    return;
  }
  if (decodedPath === '/') decodedPath = '/index.html';

  const lowerPath = decodedPath.toLowerCase();
  const isLegacyPath = LEGACY_PREFIXES.some((prefix) => decodedPath.startsWith(prefix));

  // 1. Archivos generados por Vite en dist/ (incluye assets con hash).
  const distFile = resolveInside(DIST_DIR, decodedPath);
  if (distFile) {
    const distCache = decodedPath.startsWith('/assets/')
      ? 'public, max-age=31536000, immutable'
      : 'no-cache';
    if (await serveFile(req, res, distFile, distCache)) return;
  }

  // 2. Archivos legacy permitidos: tests, módulos JS clásicos, capturas, etc.
  if (isLegacyPath) {
    let legacyPath = decodedPath;
    if (legacyPath.endsWith('/')) legacyPath += 'index.html';
    const rootFile = resolveInside(ROOT, legacyPath);
    if (rootFile) {
      const served = await serveFile(req, res, rootFile, 'no-cache');
      if (served) return;
    }
    // Para /image/ si no existe el archivo, devolver 404 sin caer en el SPA.
    sendPlain(res, 404, 'No encontrado');
    return;
  }

  // 3. Rutas de la SPA Vue (incluye compatibilidad con los .html originales).
  const isSpaRoute = SPA_ROUTES.has(lowerPath) || (!path.extname(decodedPath) && wantsHtml(req));
  if (isSpaRoute) {
    const indexFile = path.join(DIST_DIR, 'index.html');
    if (await serveFile(req, res, indexFile, 'no-cache')) return;
    sendPlain(
      res,
      503,
      'La aplicación Vue todavía no está compilada. Ejecuta "npm run build" o usa "npm run dev" para desarrollo.'
    );
    return;
  }

  sendPlain(res, 404, 'No encontrado');
}

const server = http.createServer((req, res) => {
  let pathname;
  try {
    pathname = new URL(req.url, 'http://' + HOST + ':' + PORT).pathname;
  } catch (error) {
    sendPlain(res, 400, 'Solicitud no válida');
    return;
  }

  if (pathname === '/api/chat' && req.method === 'OPTIONS') {
    setCorsHeaders(res);
    res.writeHead(204);
    res.end();
    return;
  }

  if (pathname === '/api/chat' && req.method === 'POST') {
    handleChat(req, res);
    return;
  }

  if (pathname === '/api/health' && (req.method === 'GET' || req.method === 'HEAD')) {
    handleHealth(req, res);
    return;
  }

  if (pathname === '/api/catalog' && (req.method === 'GET' || req.method === 'HEAD')) {
    handleCatalog(req, res);
    return;
  }

  if (pathname.startsWith('/api/')) {
    sendJson(res, 404, { error: 'Ruta de API no encontrada.', code: 'API_NOT_FOUND' });
    return;
  }

  serveStatic(req, res, pathname).catch((error) => {
    console.error('[Servidor] Error sirviendo archivo estático:', error);
    if (!res.headersSent) sendPlain(res, 500, 'Error interno del servidor');
    else if (!res.writableEnded) res.end();
  });
});

server.on('error', (error) => {
  if (error && error.code === 'EADDRINUSE') {
    console.error('[Servidor] El puerto ' + PORT + ' ya está en uso. Detén el proceso anterior o define PORT=otro_puerto.');
  } else {
    console.error('[Servidor] Error:', error && error.message ? error.message : error);
  }
  process.exitCode = 1;
});

server.listen(PORT, HOST, () => {
  const hasDist = fs.existsSync(path.join(DIST_DIR, 'index.html'));
  console.log('[OLLAMA ANDRÉS] Servidor local activo en http://' + HOST + ':' + PORT);
  console.log('[OLLAMA ANDRÉS] Ollama: ' + OLLAMA_URL + ' | Modelo: ' + OLLAMA_MODEL);
  console.log('[Tienda] ' + (hasDist
    ? 'Aplicación Vue compilada disponible en http://' + HOST + ':' + PORT + '/'
    : 'Sin build de Vue en dist/ (ejecuta "npm run build" para producción o "npm run dev" para desarrollo).'));
  console.log('[Pruebas] Suite clásica: http://' + HOST + ':' + PORT + '/tests/index.html');
  primeOllamaModel();
});
