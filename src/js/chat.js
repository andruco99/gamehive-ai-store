// OLLAMA ANDRÉS - Widget de chat local para CommerceFlow
(function() {
  'use strict';

  const HISTORY_KEY = 'cf_gaming_ai_history';
  const MAX_STORED_MESSAGES = 40;
  const MAX_HISTORY_SENT = 8;
  const CLIENT_TIMEOUT_MS = 60000;
  const WELCOME_TEXT = '¡Hola! Soy OLLAMA ANDRÉS, desarrollado por Andrés Vélez, tu asistente local. Puedo recomendarte productos de la tienda según tu necesidad y presupuesto, o responder cualquier pregunta general. ¿En qué te ayudo?';
  const SUGGESTIONS = [
    'Recomiéndame periféricos por menos de $150',
    '¿Qué laptops tienen en stock?',
    'Explícame qué es la fotosíntesis'
  ];

  let messages = [];
  let isSending = false;
  let root = null;
  let panel = null;
  let fab = null;
  let messagesBox = null;
  let suggestionsBox = null;
  let input = null;
  let sendBtn = null;
  let clearBtn = null;
  let closeBtn = null;
  let statusDot = null;
  let statusText = null;

  function loadStoredMessages() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((item) => item && (item.role === 'user' || item.role === 'assistant') && typeof item.content === 'string' && item.content.trim() !== '')
        .slice(-MAX_STORED_MESSAGES)
        .map((item) => ({ role: item.role, content: item.content }));
    } catch (error) {
      return [];
    }
  }

  function saveStoredMessages() {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(messages.slice(-MAX_STORED_MESSAGES)));
    } catch (error) {
      // Si el almacenamiento no está disponible, la conversación sigue en memoria.
    }
  }

  function buildWidget() {
    root = document.createElement('div');
    root.className = 'cf-ai-root';
    root.id = 'cf-ai-widget';
    root.innerHTML = `
      <button class="cf-ai-fab" id="cf-ai-fab" type="button" aria-label="Abrir chat de OLLAMA ANDRÉS" aria-expanded="false" aria-controls="cf-ai-panel">
        <i class="fa-solid fa-robot" aria-hidden="true"></i>
        <span class="cf-ai-fab-label">OLLAMA ANDRÉS</span>
      </button>
      <section class="cf-ai-panel" id="cf-ai-panel" role="dialog" aria-label="OLLAMA ANDRÉS" aria-hidden="true">
        <header class="cf-ai-header">
          <div class="cf-ai-brand">
            <div class="cf-ai-avatar cf-ai-avatar-header" aria-hidden="true"><i class="fa-solid fa-robot"></i></div>
            <div>
              <div class="cf-ai-title">OLLAMA ANDRÉS</div>
              <div class="cf-ai-status" aria-live="polite">
                <span class="cf-ai-status-dot online" id="cf-ai-status-dot" aria-hidden="true"></span>
                <span id="cf-ai-status-text">Asistente local · En línea</span>
              </div>
            </div>
          </div>
          <div class="cf-ai-header-actions">
            <button class="cf-ai-icon-btn" id="cf-ai-clear" type="button" title="Limpiar conversación" aria-label="Limpiar conversación">
              <i class="fa-solid fa-broom" aria-hidden="true"></i>
            </button>
            <button class="cf-ai-icon-btn" id="cf-ai-close" type="button" title="Cerrar chat" aria-label="Cerrar chat">
              <i class="fa-solid fa-xmark" aria-hidden="true"></i>
            </button>
          </div>
        </header>
        <div class="cf-ai-messages" id="cf-ai-messages" aria-live="polite"></div>
        <div class="cf-ai-suggestions" id="cf-ai-suggestions" aria-label="Sugerencias de preguntas"></div>
        <form class="cf-ai-form" id="cf-ai-form" autocomplete="off">
          <label for="cf-ai-input" class="visually-hidden">Escribe tu mensaje</label>
          <textarea class="cf-ai-input" id="cf-ai-input" rows="1" maxlength="2000" placeholder="Escribe tu mensaje..." aria-label="Mensaje para OLLAMA ANDRÉS"></textarea>
          <button class="cf-ai-send" id="cf-ai-send" type="submit" aria-label="Enviar mensaje">
            <i class="fa-solid fa-paper-plane" aria-hidden="true"></i>
          </button>
        </form>
        <div class="cf-ai-footer-note">OLLAMA ANDRÉS puede equivocarse. Verifica precios y stock en la tienda.</div>
      </section>
    `;
    document.body.appendChild(root);

    fab = root.querySelector('#cf-ai-fab');
    panel = root.querySelector('#cf-ai-panel');
    messagesBox = root.querySelector('#cf-ai-messages');
    suggestionsBox = root.querySelector('#cf-ai-suggestions');
    input = root.querySelector('#cf-ai-input');
    sendBtn = root.querySelector('#cf-ai-send');
    clearBtn = root.querySelector('#cf-ai-clear');
    closeBtn = root.querySelector('#cf-ai-close');
    statusDot = root.querySelector('#cf-ai-status-dot');
    statusText = root.querySelector('#cf-ai-status-text');
  }

  function renderSuggestions() {
    suggestionsBox.innerHTML = '';
    SUGGESTIONS.forEach((text) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'cf-ai-suggestion';
      button.textContent = text;
      button.addEventListener('click', () => {
        if (isSending) return;
        sendMessage(text);
      });
      suggestionsBox.appendChild(button);
    });
  }

  function showSuggestions(show) {
    suggestionsBox.style.display = show ? 'flex' : 'none';
  }

  function scrollToBottom() {
    if (!messagesBox) return;
    messagesBox.scrollTop = messagesBox.scrollHeight;
  }

  function appendInline(parent, text) {
    const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g;
    let lastIndex = 0;
    let match;
    while ((match = pattern.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parent.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
      }
      const token = match[0];
      if (token.indexOf('**') === 0) {
        const strong = document.createElement('strong');
        strong.textContent = token.slice(2, -2);
        parent.appendChild(strong);
      } else {
        const code = document.createElement('code');
        code.textContent = token.slice(1, -1);
        parent.appendChild(code);
      }
      lastIndex = match.index + token.length;
    }
    if (lastIndex < text.length) {
      parent.appendChild(document.createTextNode(text.slice(lastIndex)));
    }
  }

  function renderFormattedText(container, text) {
    container.textContent = '';
    const lines = String(text || '').split(/\r?\n/);
    lines.forEach((line, index) => {
      if (index > 0) container.appendChild(document.createElement('br'));
      const headingMatch = line.match(/^\s*#{1,6}\s+(.*)$/);
      if (headingMatch) {
        const strong = document.createElement('strong');
        strong.textContent = headingMatch[1];
        container.appendChild(strong);
        return;
      }
      const cleanLine = line.replace(/^(\s*)[-*•]\s+/, '$1• ');
      appendInline(container, cleanLine);
    });
  }

  function createMessageRow(role) {
    const row = document.createElement('div');
    row.className = 'cf-ai-msg ' + role;
    if (role === 'assistant') {
      const avatar = document.createElement('div');
      avatar.className = 'cf-ai-avatar';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.innerHTML = '<i class="fa-solid fa-robot"></i>';
      row.appendChild(avatar);
    }
    const bubble = document.createElement('div');
    bubble.className = 'cf-ai-bubble';
    row.appendChild(bubble);
    return { row: row, bubble: bubble };
  }

  function appendMessage(role, content, options) {
    const opts = options || {};
    const elements = createMessageRow(role);
    if (opts.welcome) elements.row.classList.add('cf-ai-welcome');
    if (role === 'assistant') {
      renderFormattedText(elements.bubble, content);
    } else {
      elements.bubble.textContent = content;
    }
    messagesBox.appendChild(elements.row);
    scrollToBottom();
    return elements.row;
  }

  function appendErrorMessage(message) {
    const elements = createMessageRow('assistant');
    elements.row.classList.add('cf-ai-error');
    elements.bubble.textContent = 'No pude obtener respuesta: ' + message;
    messagesBox.appendChild(elements.row);
    scrollToBottom();
  }

  function removeWelcome() {
    const welcome = messagesBox.querySelector('.cf-ai-welcome');
    if (welcome) welcome.remove();
  }

  function showTyping() {
    const elements = createMessageRow('assistant');
    elements.row.classList.add('cf-ai-typing-row');
    elements.bubble.classList.add('cf-ai-typing');
    elements.bubble.setAttribute('aria-label', 'OLLAMA ANDRÉS está escribiendo');
    elements.bubble.innerHTML = `
      <span class="cf-ai-typing-dots" aria-hidden="true"><span></span><span></span><span></span></span>
      <span class="cf-ai-typing-text">OLLAMA ANDRÉS está escribiendo...</span>
    `;
    messagesBox.appendChild(elements.row);
    scrollToBottom();
    return elements.row;
  }

  function removeTyping(element) {
    if (element && element.parentNode) element.remove();
  }

  function setBusy(busy) {
    isSending = busy;
    sendBtn.disabled = busy;
    clearBtn.disabled = busy;
    root.classList.toggle('is-sending', busy);
    messagesBox.setAttribute('aria-busy', busy ? 'true' : 'false');
  }

  function setStatus(state) {
    statusDot.classList.remove('online', 'thinking', 'offline');
    statusDot.classList.add(state);
    if (state === 'thinking') {
      statusText.textContent = 'Asistente local · Escribiendo...';
    } else if (state === 'offline') {
      statusText.textContent = 'Asistente local · Sin conexión';
    } else {
      statusText.textContent = 'Asistente local · En línea';
    }
  }

  function collectCatalogSnapshot() {
    const products = Array.isArray(window.PRODUCTS_DB) ? window.PRODUCTS_DB : [];
    return products.map((product) => ({
      id: product.id,
      title: product.title,
      brand: product.brand,
      category: product.category,
      categoryLabel: typeof window.getCategoryLabel === 'function'
        ? window.getCategoryLabel(product.category)
        : product.category,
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
    if (window.GAMING_AI_API_URL) {
      return [buildApiUrl(window.GAMING_AI_API_URL)];
    }
    const localBackend = 'http://127.0.0.1:8080/api/chat';
    if (window.location.protocol === 'file:') {
      return [localBackend];
    }
    const sameOrigin = buildApiUrl(window.location.origin);
    if (sameOrigin === localBackend) return [localBackend];
    return [sameOrigin, localBackend];
  }

  async function readStreamResponse(response, onToken, onMeta) {
    if (!response.body) {
      throw new Error('El servidor de OLLAMA ANDRÉS no devolvió un flujo de respuesta válido.');
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let accumulated = '';
    let finalData = null;

    while (true) {
      const readResult = await reader.read();
      if (readResult.done) break;
      buffer += decoder.decode(readResult.value, { stream: true });
      let newlineIndex;
      while ((newlineIndex = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, newlineIndex);
        buffer = buffer.slice(newlineIndex + 1);
        const trimmed = line.trim();
        if (!trimmed) continue;
        let payload;
        try {
          payload = JSON.parse(trimmed);
        } catch (error) {
          continue;
        }
        if (payload && payload.type === 'token') {
          const chunk = typeof payload.content === 'string' ? payload.content : '';
          if (chunk) {
            accumulated += chunk;
            if (typeof onToken === 'function') onToken(chunk);
          }
        } else if (payload && payload.type === 'done') {
          finalData = payload;
        } else if (payload && payload.type === 'error') {
          throw new Error((payload.error || 'OLLAMA ANDRÉS no pudo completar la respuesta.') + (payload.status ? ' (' + payload.status + ')' : ''));
        }
      }
    }

    const reply = String((finalData && finalData.reply) || accumulated || '').trim();
    if (!reply) {
      throw new Error('OLLAMA ANDRÉS no devolvió una respuesta.');
    }
    if (typeof onMeta === 'function' && finalData && finalData.model) {
      onMeta({ type: 'meta', engine: finalData.engine, model: finalData.model });
    }
    return {
      reply: reply,
      products: Array.isArray(finalData && finalData.products) ? finalData.products : [],
      engine: (finalData && finalData.engine) || 'ollama',
      model: (finalData && finalData.model) || null
    };
  }

  async function callChatApi(payload, onToken, onMeta) {
    const candidates = getApiCandidates();
    let lastError = null;

    for (let i = 0; i < candidates.length; i += 1) {
      const url = candidates[i];
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json, application/x-ndjson'
          },
          body: JSON.stringify(payload),
          signal: controller.signal
        });

        const contentType = response.headers.get('content-type') || '';
        if (contentType.indexOf('application/json') !== -1) {
          const data = await response.json().catch(() => null);
          if (!response.ok) {
            const apiError = new Error((data && data.error) || ('El servidor local respondió con error (' + response.status + ').'));
            apiError.isApiError = true;
            apiError.status = response.status;
            throw apiError;
          }
          if (data && data.error) {
            const apiError = new Error(data.error);
            apiError.isApiError = true;
            apiError.status = data.status || response.status;
            throw apiError;
          }
          if (data && typeof data.reply === 'string' && data.reply.trim() !== '') {
            // Respuesta inmediata (por ejemplo, consultas de tienda): se
            // entrega completa como token único.
            if (typeof onToken === 'function') onToken(data.reply);
            return data;
          }
          const invalidError = new Error('El servidor local devolvió una respuesta no válida.');
          invalidError.isApiError = true;
          throw invalidError;
        }

        if (contentType.indexOf('application/x-ndjson') !== -1 || contentType.indexOf('ndjson') !== -1) {
          return await readStreamResponse(response, onToken, onMeta);
        }

        lastError = new Error('El servidor de OLLAMA ANDRÉS no respondió en ' + url + '.');
      } catch (error) {
        if (error && error.name === 'AbortError') {
          lastError = new Error('La respuesta tardó demasiado. Intenta de nuevo con una pregunta más corta.');
          lastError.isTimeout = true;
        } else if (error && error.isApiError) {
          lastError = error;
          if (error.status !== 404 && error.status !== 405) {
            throw error;
          }
        } else {
          lastError = error;
        }
      } finally {
        clearTimeout(timer);
      }
    }

    if (lastError && !lastError.isApiError && !lastError.isTimeout) {
      throw new Error('No pude conectar con el backend local de OLLAMA ANDRÉS. Asegúrate de ejecutar "node server.js" en el puerto 8080.');
    }
    throw lastError || new Error('No se pudo contactar con OLLAMA ANDRÉS.');
  }

  function autoResizeInput() {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 110) + 'px';
  }

  async function sendMessage(rawText) {
    const text = String(rawText || '').trim();
    if (!text || isSending) return;

    if (text.length > 2000) {
      appendErrorMessage('El mensaje es demasiado largo (máximo 2000 caracteres).');
      return;
    }

    const previousHistory = messages.slice(-MAX_HISTORY_SENT).map((item) => ({
      role: item.role,
      content: item.content
    }));

    removeWelcome();
    showSuggestions(false);
    appendMessage('user', text);
    messages.push({ role: 'user', content: text });
    saveStoredMessages();

    input.value = '';
    autoResizeInput();
    setBusy(true);
    setStatus('thinking');

    // Fila de asistente: muestra un indicador de carga y la respuesta se
    // renderiza completa cuando el modelo termina de generarla.
    const target = createMessageRow('assistant');
    target.row.classList.add('cf-ai-msg', 'assistant');
    target.bubble.setAttribute('aria-label', 'OLLAMA ANDRÉS está respondiendo');
    target.bubble.classList.add('cf-ai-typing');
    target.bubble.innerHTML = '<span class="cf-ai-typing-dots" aria-hidden="true"><span></span><span></span><span></span></span>';
    messagesBox.appendChild(target.row);
    target.content = '';
    scrollToBottom();

    try {
      const data = await callChatApi({
        message: text,
        history: previousHistory,
        products: collectCatalogSnapshot(),
        stream: false
      }, (token) => {
        // Se acumula sin renderizar: la respuesta completa aparece al terminar.
        target.content += token;
      }, () => {});
      target.bubble.classList.remove('cf-ai-typing');
      if (!target.content.trim()) throw new Error('OLLAMA ANDRÉS no devolvió una respuesta.');
      target.content = String(data && data.reply ? data.reply : target.content).trim();
      renderFormattedText(target.bubble, target.content);
      messages.push({ role: 'assistant', content: target.content });
      saveStoredMessages();
      setStatus('online');
    } catch (error) {
      if (!target.content.trim() && target.row.parentNode) target.row.remove();
      appendErrorMessage(error && error.message ? error.message : 'Ocurrió un error inesperado al contactar con OLLAMA ANDRÉS.');
      setStatus('offline');
    } finally {
      setBusy(false);
      if (root.classList.contains('open')) input.focus({ preventScroll: true });
    }
  }

  function showStoredConversation() {
    messagesBox.innerHTML = '';
    if (messages.length === 0) {
      appendMessage('assistant', WELCOME_TEXT, { welcome: true });
      showSuggestions(true);
      return;
    }
    showSuggestions(false);
    messages.forEach((item) => appendMessage(item.role, item.content));
  }

  function clearConversation() {
    if (isSending) return;
    messages = [];
    saveStoredMessages();
    showStoredConversation();
    setStatus('online');
    if (root.classList.contains('open')) input.focus({ preventScroll: true });
  }

  function openPanel() {
    root.classList.add('open');
    panel.setAttribute('aria-hidden', 'false');
    fab.setAttribute('aria-expanded', 'true');
    scrollToBottom();
    setTimeout(() => input.focus({ preventScroll: true }), 60);
  }

  function closePanel() {
    root.classList.remove('open');
    panel.setAttribute('aria-hidden', 'true');
    fab.setAttribute('aria-expanded', 'false');
    fab.focus({ preventScroll: true });
  }

  function init() {
    if (document.getElementById('cf-ai-widget')) return;
    messages = loadStoredMessages();
    buildWidget();
    renderSuggestions();
    showStoredConversation();

    fab.addEventListener('click', () => {
      if (root.classList.contains('open')) closePanel();
      else openPanel();
    });
    closeBtn.addEventListener('click', closePanel);
    clearBtn.addEventListener('click', clearConversation);

    input.addEventListener('input', autoResizeInput);
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        sendMessage(input.value);
      }
    });

    root.querySelector('#cf-ai-form').addEventListener('submit', (event) => {
      event.preventDefault();
      sendMessage(input.value);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && root.classList.contains('open')) {
        closePanel();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
