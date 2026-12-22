'use strict';

// OLLAMA ANDRÉS - Cliente local para Ollama con cola de concurrencia, caché,
// cancelación y streaming NDJSON. Sin dependencias externas.

const crypto = require('crypto');

function httpError(status, message, extra) {
  const error = new Error(message);
  error.status = status;
  if (extra && typeof extra === 'object') Object.assign(error, extra);
  return error;
}

function createOllamaClient(options) {
  const config = options || {};
  const baseUrl = String(config.baseUrl || 'http://127.0.0.1:11434').replace(/\/+$/, '');
  const model = config.model || 'qwen-coder-andres:latest';
  const timeoutMs = Number(config.timeoutMs) || 45000;
  const maxConcurrent = Math.max(1, Number(config.maxConcurrent) || 2);
  const maxQueue = Math.max(0, Number(config.maxQueue) || 8);
  const cacheTtlMs = Number(config.cacheTtlMs) || 10 * 60 * 1000;
  const cacheMax = Math.max(1, Number(config.cacheMax) || 60);

  let active = 0;
  const queue = [];
  const cache = new Map();
  const inFlight = new Map();

  function getStats() {
    return {
      active: active,
      queued: queue.length,
      maxConcurrent: maxConcurrent,
      maxQueue: maxQueue,
      cacheEntries: cache.size
    };
  }

  function getCacheKey(messages, options) {
    const payload = JSON.stringify({
      model: model,
      messages: messages,
      temperature: (options && options.temperature) || 0.3,
      numPredict: (options && options.numPredict) || 200
    });
    return crypto.createHash('sha1').update(payload).digest('hex');
  }

  function readCache(key) {
    const entry = cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      cache.delete(key);
      return null;
    }
    // Renovar posición LRU.
    cache.delete(key);
    cache.set(key, entry);
    return entry.value;
  }

  function writeCache(key, value) {
    cache.set(key, { value: value, expiresAt: Date.now() + cacheTtlMs });
    while (cache.size > cacheMax) {
      const oldest = cache.keys().next().value;
      cache.delete(oldest);
    }
  }

  function acquireSlot(signal) {
    if (active < maxConcurrent) {
      active += 1;
      return Promise.resolve();
    }
    if (queue.length >= maxQueue) {
      return Promise.reject(httpError(503, 'OLLAMA ANDRÉS está atendiendo muchas solicitudes en este momento. Intenta de nuevo en unos segundos.', { code: 'BUSY', retryAfter: 5 }));
    }
    return new Promise((resolve, reject) => {
      const entry = { resolve: resolve, reject: reject, signal: signal, onAbort: null };
      if (signal) {
        entry.onAbort = () => {
          const index = queue.indexOf(entry);
          if (index !== -1) queue.splice(index, 1);
          reject(httpError(499, 'Solicitud cancelada por el cliente.', { code: 'ABORTED' }));
        };
        if (signal.aborted) {
          entry.onAbort();
          return;
        }
        signal.addEventListener('abort', entry.onAbort, { once: true });
      }
      queue.push(entry);
    });
  }

  function releaseSlot() {
    active = Math.max(0, active - 1);
    while (queue.length > 0 && active < maxConcurrent) {
      const next = queue.shift();
      if (next.signal && next.signal.aborted) continue;
      if (next.signal && next.onAbort) next.signal.removeEventListener('abort', next.onAbort);
      active += 1;
      next.resolve();
    }
  }

  function createRequestController(signal, timeout) {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeout);

    const onExternalAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) controller.abort();
      else signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    return {
      controller: controller,
      didTimeout: () => timedOut,
      cleanup: () => {
        clearTimeout(timer);
        if (signal) signal.removeEventListener('abort', onExternalAbort);
      }
    };
  }

  function mapOllamaError(error, timedOut, signal) {
    if (signal && signal.aborted) {
      return httpError(499, 'Solicitud cancelada por el cliente.', { code: 'ABORTED' });
    }
    if (timedOut || (error && error.name === 'AbortError')) {
      return httpError(504, 'Ollama tardó demasiado en responder. Intenta de nuevo o usa una pregunta más corta.', { code: 'TIMEOUT' });
    }
    const code = error && error.cause && error.cause.code;
    if (code === 'ECONNREFUSED') {
      return httpError(503, 'No se pudo conectar con Ollama en ' + baseUrl + '. Verifica que el servicio local esté encendido.', { code: 'OLLAMA_UNAVAILABLE' });
    }
    return httpError(503, 'No se pudo conectar con el servicio local de Ollama. Verifica que esté disponible en ' + baseUrl + '.', { code: 'OLLAMA_UNAVAILABLE' });
  }

  function parseOllamaErrorMessage(status, data, rawText) {
    const detail = data && data.error ? String(data.error) : (rawText ? rawText.slice(0, 240) : 'HTTP ' + status);
    if (/model/i.test(detail) && (/not found/i.test(detail) || /does not exist/i.test(detail))) {
      return httpError(502, 'El modelo "' + model + '" no está disponible en Ollama. Debe estar instalado localmente (por ejemplo: ollama pull ' + model + ').', { code: 'MODEL_NOT_FOUND' });
    }
    return httpError(502, 'Ollama respondió con un error: ' + detail, { code: 'OLLAMA_ERROR' });
  }

  function cleanReply(text) {
    return String(text || '')
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .trim();
  }

  async function requestChat(messages, requestOptions) {
    const opts = requestOptions || {};
    const stream = Boolean(opts.stream);
    const signal = opts.signal;
    const onToken = typeof opts.onToken === 'function' ? opts.onToken : null;
    const temperature = typeof opts.temperature === 'number' ? opts.temperature : 0.3;
    const numPredict = typeof opts.numPredict === 'number' ? opts.numPredict : 200;

    const reqController = createRequestController(signal, timeoutMs);
    let response;
    try {
      response = await fetch(baseUrl + '/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: reqController.controller.signal,
        body: JSON.stringify({
          model: model,
          messages: messages,
          stream: stream,
          keep_alive: '30m',
          options: {
            temperature: temperature,
            top_p: 0.9,
            // Muestreo más barato: misma calidad percibida, menos cómputo por token.
            top_k: 20,
            // Procesa el prompt en lotes más grandes para reducir la latencia inicial.
            num_batch: 1024,
            num_ctx: 2048,
            num_predict: numPredict
          }
        })
      });
    } catch (error) {
      reqController.cleanup();
      throw mapOllamaError(error, reqController.didTimeout(), signal);
    }

    if (!response.ok) {
      let rawText = '';
      let data = null;
      try {
        rawText = await response.text();
        data = JSON.parse(rawText);
      } catch (error) {
        // Se conserva el texto crudo para el mensaje de error.
      }
      reqController.cleanup();
      throw parseOllamaErrorMessage(response.status, data, rawText);
    }

    try {
      if (!stream) {
        const rawText = await response.text();
        let data;
        try {
          data = JSON.parse(rawText);
        } catch (error) {
          throw httpError(502, 'Ollama devolvió una respuesta no válida.', { code: 'INVALID_RESPONSE' });
        }
        if (data && data.error) throw parseOllamaErrorMessage(response.status, data, rawText);
        const reply = cleanReply(data && data.message && typeof data.message.content === 'string'
          ? data.message.content
          : (data && typeof data.response === 'string' ? data.response : ''));
        if (!reply) {
          throw httpError(502, 'Ollama devolvió una respuesta vacía. Intenta reformular tu pregunta.', { code: 'EMPTY_RESPONSE' });
        }
        return reply;
      }

      if (!response.body) {
        throw httpError(502, 'Ollama no devolvió un flujo de respuesta válido.', { code: 'INVALID_RESPONSE' });
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let fullText = '';
      let streamError = null;

      const processLine = (line) => {
        const trimmed = line.trim();
        if (!trimmed) return;
        let data;
        try {
          data = JSON.parse(trimmed);
        } catch (error) {
          return;
        }
        if (data && data.error) {
          streamError = parseOllamaErrorMessage(200, data, trimmed);
          return;
        }
        const chunk = data && data.message && typeof data.message.content === 'string'
          ? data.message.content
          : (data && typeof data.response === 'string' ? data.response : '');
        if (chunk) {
          fullText += chunk;
          if (onToken) onToken(chunk);
        }
      };

      while (true) {
        const readResult = await reader.read();
        if (readResult.done) break;
        buffer += decoder.decode(readResult.value, { stream: true });
        let newlineIndex;
        while ((newlineIndex = buffer.indexOf('\n')) !== -1) {
          const line = buffer.slice(0, newlineIndex);
          buffer = buffer.slice(newlineIndex + 1);
          processLine(line);
          if (streamError) break;
        }
        if (streamError) break;
      }
      if (!streamError) {
        buffer += decoder.decode();
        if (buffer.trim()) processLine(buffer);
      }
      if (streamError) throw streamError;

      const reply = cleanReply(fullText);
      if (!reply) {
        throw httpError(502, 'Ollama devolvió una respuesta vacía. Intenta reformular tu pregunta.', { code: 'EMPTY_RESPONSE' });
      }
      return reply;
    } catch (error) {
      if (error && error.status) throw error;
      throw mapOllamaError(error, reqController.didTimeout(), signal);
    } finally {
      reqController.cleanup();
    }
  }

  async function chat(messages, requestOptions) {
    const opts = requestOptions || {};
    const stream = Boolean(opts.stream);
    const cacheKey = getCacheKey(messages, opts);

    const cached = readCache(cacheKey);
    if (cached) {
      if (stream && typeof opts.onToken === 'function') opts.onToken(cached);
      return cached;
    }

    // Deduplicar solicitudes idénticas no-streaming que ya estén en curso.
    if (!stream && inFlight.has(cacheKey)) {
      return inFlight.get(cacheKey);
    }

    const run = (async () => {
      await acquireSlot(opts.signal);
      try {
        const reply = await requestChat(messages, opts);
        writeCache(cacheKey, reply);
        return reply;
      } finally {
        releaseSlot();
      }
    })();

    if (!stream) {
      inFlight.set(cacheKey, run);
      try {
        return await run;
      } finally {
        inFlight.delete(cacheKey);
      }
    }
    return run;
  }

  async function health() {
    let ollamaOk = false;
    let models = [];
    let errorMessage = null;

    try {
      const response = await fetch(baseUrl + '/api/tags', { method: 'GET', signal: AbortSignal.timeout(5000) });
      if (response.ok) {
        const data = await response.json();
        models = (data.models || []).map((item) => item.name || item.model).filter(Boolean);
        ollamaOk = true;
      } else {
        errorMessage = 'Ollama respondió con HTTP ' + response.status + '.';
      }
    } catch (error) {
      errorMessage = error && error.name === 'TimeoutError'
        ? 'Ollama no respondió a tiempo.'
        : 'No se pudo conectar con Ollama en ' + baseUrl + '.';
    }

    const modelAvailable = models.some((name) => name === model || name.split(':')[0] === model);
    const payload = {
      ok: ollamaOk && modelAvailable,
      ollama: ollamaOk,
      model: model,
      modelAvailable: modelAvailable,
      models: models,
      queue: getStats()
    };
    if (!ollamaOk && errorMessage) payload.error = errorMessage;
    if (ollamaOk && !modelAvailable) {
      payload.error = 'El modelo "' + model + '" no está instalado en Ollama.';
    }
    return payload;
  }

  return {
    model: model,
    baseUrl: baseUrl,
    chat: chat,
    health: health,
    getStats: getStats
  };
}

module.exports = { createOllamaClient, httpError };
