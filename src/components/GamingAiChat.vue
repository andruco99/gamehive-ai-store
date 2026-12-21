<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

const HISTORY_KEY = 'cf_gaming_ai_history';
const MAX_STORED_MESSAGES = 40;
const MAX_HISTORY_SENT = 8;
const MAX_MESSAGE_LENGTH = 2000;
const CLIENT_TIMEOUT_MS = 60000;
const WELCOME_TEXT = '¡Hola! Soy OLLAMA ANDRÉS, desarrollado por Andrés Vélez, tu asistente local. Puedo recomendarte productos de la tienda según tu necesidad y presupuesto, o responder cualquier pregunta general. ¿En qué te ayudo?';
const SUGGESTIONS = [
  'Recomiéndame periféricos por menos de $150',
  '¿Qué laptops tienen en stock?',
  'Compara el iPhone 15 Pro Max con el Galaxy S24 Ultra',
  'Explícame qué es la fotosíntesis'
];

let messageSequence = 0;
function nextId() {
  messageSequence += 1;
  return 'msg-' + Date.now() + '-' + messageSequence;
}

function loadStoredMessages() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && (item.role === 'user' || item.role === 'assistant') && typeof item.content === 'string' && item.content.trim() !== '')
      .slice(-MAX_STORED_MESSAGES)
      .map((item) => ({ id: nextId(), role: item.role, content: item.content, products: [], error: false, streaming: false }));
  } catch (error) {
    return [];
  }
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatInline(text) {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

// Render seguro: se escapa todo el texto antes de aplicar negritas, código,
// encabezados y viñetas simples. Nunca se inserta HTML del modelo o del usuario.
function renderRichText(text) {
  return escapeHtml(text)
    .split(/\r?\n/)
    .map((line) => {
      const heading = line.match(/^\s*#{1,6}\s+(.*)$/);
      if (heading) return '<strong>' + formatInline(heading[1]) + '</strong>';
      const cleanLine = line.replace(/^(\s*)[-*•]\s+/, '$1• ');
      return formatInline(cleanLine);
    })
    .join('<br>');
}

function formatPrice(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? '$' + numeric.toFixed(2) : '';
}

const messages = ref(loadStoredMessages());
const isOpen = ref(false);
const isSending = ref(false);
const status = ref('online');
const inputText = ref('');
const messagesBox = ref(null);
const inputEl = ref(null);
const fabEl = ref(null);
let activeAbortController = null;

const showWelcome = computed(() => messages.value.length === 0);
const showSuggestions = computed(() => messages.value.length === 0 && !isSending.value);
const statusText = computed(() => {
  if (status.value === 'thinking') return 'Asistente local · Escribiendo...';
  if (status.value === 'offline') return 'Asistente local · Sin conexión';
  return 'Asistente local · En línea';
});

function saveStoredMessages() {
  try {
    const history = messages.value
      .filter((item) => !item.error && !item.streaming && (item.role === 'user' || item.role === 'assistant') && item.content.trim() !== '')
      .slice(-MAX_STORED_MESSAGES)
      .map((item) => ({ role: item.role, content: item.content }));
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch (error) {
    // Si localStorage no está disponible, la conversación sigue en memoria.
  }
}

function scrollToBottom() {
  nextTick(() => {
    const box = messagesBox.value;
    if (box) box.scrollTop = box.scrollHeight;
  });
}

function focusInput() {
  nextTick(() => {
    if (inputEl.value) inputEl.value.focus({ preventScroll: true });
  });
}

function autoResizeInput() {
  const el = inputEl.value;
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 110) + 'px';
}

function openPanel() {
  isOpen.value = true;
  scrollToBottom();
  setTimeout(focusInput, 60);
}

function closePanel() {
  isOpen.value = false;
  nextTick(() => {
    if (fabEl.value) fabEl.value.focus({ preventScroll: true });
  });
}

function togglePanel() {
  if (isOpen.value) closePanel();
  else openPanel();
}

function collectCatalogSnapshot() {
  const products = Array.isArray(window.PRODUCTS_DB) ? window.PRODUCTS_DB : [];
  return products.map((product) => ({
    id: product.id,
    title: product.title,
    brand: product.brand,
    category: product.category,
    categoryLabel: typeof window.getCategoryLabel === 'function' ? window.getCategoryLabel(product.category) : product.category,
    price: product.price,
    oldPrice: product.oldPrice,
    rating: product.rating,
    stock: product.stock,
    specs: product.specs || {}
  }));
}

function buildApiUrl(base) {
  const trimmed = String(base || '').replace(/\/+$/, '');
  if (!trimmed) return '';
  return /\/api\/chat$/.test(trimmed) ? trimmed : trimmed + '/api/chat';
}

function getApiCandidates() {
  if (window.GAMING_AI_API_URL) return [buildApiUrl(window.GAMING_AI_API_URL)];
  const localBackend = 'http://127.0.0.1:8080/api/chat';
  if (window.location.protocol === 'file:') return [localBackend];
  const sameOrigin = buildApiUrl(window.location.origin);
  if (sameOrigin === localBackend) return [localBackend];
  return [sameOrigin, localBackend];
}

function createApiError(message, status, code) {
  const error = new Error(message);
  error.isApiError = true;
  error.status = status;
  error.code = code;
  return error;
}

async function readStreamResponse(response, onToken, onMeta) {
  if (!response.body) {
    throw createApiError('El servidor de OLLAMA ANDRÉS no devolvió un flujo de respuesta válido.', response.status, 'INVALID_STREAM');
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let accumulated = '';
  let finalData = null;
  let streamError = null;

  const processLine = (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let payload;
    try {
      payload = JSON.parse(trimmed);
    } catch (error) {
      return;
    }
    if (payload.type === 'meta') {
      if (onMeta) onMeta(payload);
    } else if (payload.type === 'token') {
      const chunk = typeof payload.content === 'string' ? payload.content : '';
      if (chunk) {
        accumulated += chunk;
        onToken(chunk);
      }
    } else if (payload.type === 'done') {
      finalData = payload;
      if (!accumulated && typeof payload.reply === 'string') {
        accumulated = payload.reply;
        onToken(payload.reply);
      }
    } else if (payload.type === 'error') {
      streamError = createApiError(payload.error || 'OLLAMA ANDRÉS no pudo completar la respuesta.', payload.status || 500, payload.code || 'STREAM_ERROR');
    }
  };

  while (true) {
    const readResult = await reader.read();
    if (readResult.done) break;
    buffer += decoder.decode(readResult.value, { stream: true });
    let newlineIndex;
    while ((newlineIndex = buffer.indexOf('\n')) !== -1) {
      processLine(buffer.slice(0, newlineIndex));
      buffer = buffer.slice(newlineIndex + 1);
      if (streamError) break;
    }
    if (streamError) break;
  }
  if (!streamError) {
    buffer += decoder.decode();
    if (buffer.trim()) processLine(buffer);
  }
  if (streamError) {
    try { await reader.cancel(); } catch (error) { /* flujo ya cerrado */ }
    throw streamError;
  }

  const reply = String((finalData && finalData.reply) || accumulated || '').trim();
  if (!reply) {
    throw createApiError('OLLAMA ANDRÉS no devolvió una respuesta.', 502, 'EMPTY_RESPONSE');
  }
  return {
    reply: reply,
    products: Array.isArray(finalData && finalData.products) ? finalData.products : [],
    engine: (finalData && finalData.engine) || 'ollama',
    model: finalData && finalData.model,
    meta: finalData && finalData.timingMs ? { timingMs: finalData.timingMs } : {}
  };
}

async function callChatApi(payload, onToken, onMeta, externalSignal) {
  const candidates = getApiCandidates();
  let lastError = null;

  for (const url of candidates) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) controller.abort();
      else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json, application/x-ndjson' },
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      const contentType = response.headers.get('content-type') || '';
      if (!response.ok) {
        let data = null;
        try { data = await response.json(); } catch (error) { /* respuesta sin JSON */ }
        const apiError = createApiError(
          (data && data.error) || ('El servidor local respondió con error (' + response.status + ').'),
          response.status,
          data && data.code
        );
        if (response.status === 404 || response.status === 405) {
          lastError = apiError;
          continue;
        }
        throw apiError;
      }

      if (contentType.includes('application/json')) {
        const data = await response.json().catch(() => null);
        if (data && data.error) throw createApiError(data.error, response.status, data.code);
        const reply = data && typeof data.reply === 'string' ? data.reply.trim() : '';
        if (!reply) throw createApiError('El servidor local devolvió una respuesta no válida.', response.status, 'INVALID_RESPONSE');
        if (onMeta) onMeta({ type: 'meta', engine: data.engine, model: data.model });
        onToken(reply);
        return {
          reply: reply,
          products: Array.isArray(data.products) ? data.products : [],
          engine: data.engine || 'catalog',
          model: data.model,
          meta: data.meta || {}
        };
      }

      if (contentType.includes('application/x-ndjson') || contentType.includes('ndjson')) {
        return await readStreamResponse(response, onToken, onMeta);
      }

      lastError = createApiError('El servidor de OLLAMA ANDRÉS no respondió con un formato válido en ' + url + '.', response.status, 'INVALID_RESPONSE');
    } catch (error) {
      if (error && error.name === 'AbortError') {
        if (externalSignal && externalSignal.aborted) {
          const abortError = new Error('Petición detenida.');
          abortError.isAborted = true;
          throw abortError;
        }
        const timeoutError = new Error('La respuesta tardó demasiado. Intenta de nuevo con una pregunta más corta.');
        timeoutError.isTimeout = true;
        throw timeoutError;
      }
      if (error && error.isApiError) {
        if (error.status === 404 || error.status === 405) {
          lastError = error;
          continue;
        }
        throw error;
      }
      lastError = error;
    } finally {
      clearTimeout(timer);
      if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }

  if (lastError && lastError.isApiError) throw lastError;
  throw new Error('No pude conectar con el backend local de OLLAMA ANDRÉS. Asegúrate de ejecutar "node server.js" en el puerto 8080.');
}

function stopRequest() {
  if (activeAbortController) {
    activeAbortController.abort();
    activeAbortController = null;
  }
}

function validHistoryMessages() {
  return messages.value.filter((item) => !item.error && !item.streaming && (item.role === 'user' || item.role === 'assistant') && item.content.trim() !== '');
}

function historyBeforeLastUser() {
  const valid = validHistoryMessages();
  if (valid.length > 0 && valid[valid.length - 1].role === 'user') valid.pop();
  return valid.slice(-MAX_HISTORY_SENT).map((item) => ({ role: item.role, content: item.content }));
}

async function requestAssistant(text) {
  const history = historyBeforeLastUser();
  isSending.value = true;
  status.value = 'thinking';
  scrollToBottom();

  // AbortController por petición: permite cancelar el fetch del backend
  // cuando el usuario pulsa "Detener", al cerrar el panel o desmontar.
  const abortController = new AbortController();
  activeAbortController = abortController;

  const placeholder = {
    id: nextId(),
    role: 'assistant',
    content: '',
    products: [],
    error: false,
    streaming: true,
    retryText: text
  };
  messages.value.push(placeholder);
  const target = messages.value[messages.value.length - 1];
  scrollToBottom();

  let pendingReply = '';
  try {
    const data = await callChatApi(
      {
        message: text,
        history: history,
        products: collectCatalogSnapshot(),
        stream: false
      },
      (token) => {
        // Se acumula sin renderizar: la respuesta completa aparece al terminar.
        pendingReply += token;
      },
      () => { /* metadatos de motor/modelo informativos */ },
      abortController.signal
    );
    target.streaming = false;
    target.error = false;
    target.content = data.reply || pendingReply || target.content;
    target.products = data.products || [];
    target.retryText = '';
    saveStoredMessages();
    status.value = 'online';
  } catch (error) {
    if (error && error.isAborted) {
      // Petición cancelada: se conserva el texto parcial ya escrito.
      target.streaming = false;
      target.error = false;
      if (!String(target.content || '').trim()) {
        target.content = 'Petición detenida.';
      }
      target.retryText = '';
      saveStoredMessages();
      status.value = 'online';
    } else {
      target.streaming = false;
      target.error = true;
      target.products = [];
      target.content = 'No pude obtener respuesta: ' + (error && error.message ? error.message : 'Ocurrió un error inesperado al contactar con OLLAMA ANDRÉS.');
      target.retryText = text;
      status.value = 'offline';
    }
  } finally {
    if (activeAbortController === abortController) activeAbortController = null;
    isSending.value = false;
    scrollToBottom();
    if (isOpen.value) focusInput();
  }
}

async function sendMessage(rawText) {
  const text = String(rawText != null ? rawText : inputText.value).trim();
  if (!text || isSending.value) return;

  if (text.length > MAX_MESSAGE_LENGTH) {
    messages.value.push({
      id: nextId(),
      role: 'assistant',
      content: 'No pude obtener respuesta: El mensaje es demasiado largo (máximo ' + MAX_MESSAGE_LENGTH + ' caracteres).',
      products: [],
      error: true,
      streaming: false,
      retryText: ''
    });
    scrollToBottom();
    return;
  }

  messages.value.push({ id: nextId(), role: 'user', content: text, products: [], error: false, streaming: false });
  inputText.value = '';
  autoResizeInput();
  saveStoredMessages();
  scrollToBottom();
  await requestAssistant(text);
}

function retryMessage(message) {
  if (isSending.value || !message || !message.retryText) return;
  const index = messages.value.findIndex((item) => item.id === message.id);
  if (index !== -1) messages.value.splice(index, 1);
  requestAssistant(message.retryText);
}

function useSuggestion(text) {
  if (isSending.value) return;
  sendMessage(text);
}

function clearConversation() {
  if (isSending.value) return;
  messages.value = [];
  saveStoredMessages();
  status.value = 'online';
  scrollToBottom();
  if (isOpen.value) focusInput();
}

function handleInput() {
  autoResizeInput();
}

function handleKeydown(event) {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    sendMessage();
  }
}

function handleGlobalKeydown(event) {
  if (event.key === 'Escape' && isOpen.value) closePanel();
}

watch(isOpen, (open) => {
  if (open) {
    scrollToBottom();
  } else if (activeAbortController) {
    // Al cerrar el panel se cancela la petición en curso.
    activeAbortController.abort();
    activeAbortController = null;
  }
});

onMounted(() => {
  document.addEventListener('keydown', handleGlobalKeydown);
});

onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleGlobalKeydown);
  if (activeAbortController) {
    activeAbortController.abort();
    activeAbortController = null;
  }
});
</script>

<template>
  <div class="cf-ai-root" :class="{ open: isOpen, 'is-sending': isSending }" id="cf-ai-widget">
    <button
      ref="fabEl"
      class="cf-ai-fab"
      id="cf-ai-fab"
      type="button"
      :aria-label="isOpen ? 'Cerrar chat de OLLAMA ANDRÉS' : 'Abrir chat de OLLAMA ANDRÉS'"
      :aria-expanded="isOpen ? 'true' : 'false'"
      aria-controls="cf-ai-panel"
      @click="togglePanel"
    >
      <i class="fa-solid" :class="isOpen ? 'fa-chevron-down' : 'fa-robot'" aria-hidden="true"></i>
      <span class="cf-ai-fab-label">OLLAMA ANDRÉS</span>
      <span v-if="!isOpen && status === 'thinking'" class="cf-ai-fab-dot" aria-hidden="true"></span>
    </button>

    <section class="cf-ai-panel" id="cf-ai-panel" role="dialog" aria-label="OLLAMA ANDRÉS" :aria-hidden="isOpen ? 'false' : 'true'">
      <header class="cf-ai-header">
        <div class="cf-ai-brand">
          <div class="cf-ai-avatar cf-ai-avatar-header" aria-hidden="true"><i class="fa-solid fa-robot"></i></div>
          <div>
            <div class="cf-ai-title">OLLAMA ANDRÉS</div>
            <div class="cf-ai-status" aria-live="polite">
              <span class="cf-ai-status-dot" :class="status" aria-hidden="true"></span>
              <span>{{ statusText }}</span>
            </div>
          </div>
        </div>
        <div class="cf-ai-header-actions">
          <button
            class="cf-ai-icon-btn"
            id="cf-ai-clear"
            type="button"
            title="Limpiar conversación"
            aria-label="Limpiar conversación"
            :disabled="isSending"
            @click="clearConversation"
          >
            <i class="fa-solid fa-broom" aria-hidden="true"></i>
          </button>
          <button class="cf-ai-icon-btn" id="cf-ai-close" type="button" title="Cerrar chat" aria-label="Cerrar chat" @click="closePanel">
            <i class="fa-solid fa-xmark" aria-hidden="true"></i>
          </button>
        </div>
      </header>

      <div ref="messagesBox" class="cf-ai-messages" id="cf-ai-messages" aria-live="polite" :aria-busy="isSending ? 'true' : 'false'">
        <template v-if="showWelcome">
          <div class="cf-ai-msg assistant cf-ai-welcome">
            <div class="cf-ai-avatar" aria-hidden="true"><i class="fa-solid fa-robot"></i></div>
            <div class="cf-ai-bubble">{{ WELCOME_TEXT }}</div>
          </div>
        </template>

        <template v-for="message in messages" :key="message.id">
          <div class="cf-ai-msg" :class="[message.role, { 'cf-ai-error': message.error }]">
            <div v-if="message.role === 'assistant'" class="cf-ai-avatar" aria-hidden="true"><i class="fa-solid fa-robot"></i></div>
            <div class="cf-ai-bubble">
              <template v-if="message.streaming && !message.content">
                <span class="cf-ai-typing" aria-label="OLLAMA ANDRÉS está escribiendo">
                  <span class="cf-ai-typing-dots" aria-hidden="true"><span></span><span></span><span></span></span>
                  <span class="cf-ai-typing-text">OLLAMA ANDRÉS está escribiendo...</span>
                </span>
              </template>
              <template v-else-if="message.role === 'assistant' && !message.error">
                <div class="cf-ai-rich" v-html="renderRichText(message.content)"></div>
              </template>
              <template v-else>{{ message.content }}</template>

              <div v-if="message.error && message.retryText" class="cf-ai-error-actions">
                <button type="button" class="cf-ai-retry-btn" :disabled="isSending" @click="retryMessage(message)">
                  <i class="fa-solid fa-rotate-right me-1" aria-hidden="true"></i> Reintentar
                </button>
              </div>

              <div v-if="message.products && message.products.length" class="cf-ai-products">
                <router-link
                  v-for="product in message.products.slice(0, 4)"
                  :key="product.id"
                  class="cf-ai-product"
                  :to="{ path: '/product.html', query: { id: product.id } }"
                >
                  <span class="cf-ai-product-title">{{ product.title }}</span>
                  <span class="cf-ai-product-meta">{{ formatPrice(product.price) }} · {{ product.stock > 0 ? product.stock + ' en stock' : 'Agotado' }}</span>
                </router-link>
              </div>
            </div>
          </div>
        </template>
      </div>

      <div v-show="showSuggestions" class="cf-ai-suggestions" id="cf-ai-suggestions" aria-label="Sugerencias de preguntas">
        <button
          v-for="suggestion in SUGGESTIONS"
          :key="suggestion"
          type="button"
          class="cf-ai-suggestion"
          :disabled="isSending"
          @click="useSuggestion(suggestion)"
        >
          {{ suggestion }}
        </button>
      </div>

      <form class="cf-ai-form" id="cf-ai-form" autocomplete="off" @submit.prevent="sendMessage()">
        <label for="cf-ai-input" class="visually-hidden">Escribe tu mensaje</label>
        <textarea
          ref="inputEl"
          v-model="inputText"
          class="cf-ai-input"
          id="cf-ai-input"
          rows="1"
          :maxlength="MAX_MESSAGE_LENGTH"
          placeholder="Escribe tu mensaje..."
          aria-label="Mensaje para OLLAMA ANDRÉS"
          @input="handleInput"
          @keydown="handleKeydown"
        ></textarea>
        <button class="cf-ai-send" id="cf-ai-send" type="submit" aria-label="Enviar mensaje" :disabled="isSending || !inputText.trim()">
          <i class="fa-solid" :class="isSending ? 'fa-spinner fa-spin' : 'fa-paper-plane'" aria-hidden="true"></i>
        </button>
        <button
          v-if="isSending"
          type="button"
          class="cf-ai-send"
          @click="stopRequest"
          aria-label="Detener"
          title="Detener"
        >
          <i class="fa-solid fa-stop" aria-hidden="true"></i>
        </button>
      </form>
      <div class="cf-ai-footer-note">OLLAMA ANDRÉS puede equivocarse. Verifica precios y stock en la tienda.</div>
    </section>
  </div>
</template>
