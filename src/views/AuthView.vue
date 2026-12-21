<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth.js';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

function normalizeRedirect(target) {
  const value = String(target || '').trim();
  if (!value || /^https?:\/\//i.test(value) || value.startsWith('//')) return '/dashboard.html';
  return value.startsWith('/') ? value : '/' + value;
}

const redirectTarget = computed(() => normalizeRedirect(route.query.redirect || 'dashboard.html'));

const activeTab = ref('login');
const loginEmail = ref('');
const loginPassword = ref('');
const rememberMe = ref(true);
const loginLoading = ref(false);
const loginEmailInvalid = ref(false);
const loginPasswordInvalid = ref(false);

const regName = ref('');
const regEmail = ref('');
const regPassword = ref('');
const regConfirmPassword = ref('');
const regLoading = ref(false);
const regNameInvalid = ref(false);
const regEmailInvalid = ref(false);
const regPasswordInvalid = ref(false);
const regConfirmInvalid = ref(false);

const showForgot = ref(false);
const forgotEmail = ref('');

let loginTimer = null;
let registerTimer = null;

function switchTab(tab) {
  activeTab.value = tab;
}

function submitLogin() {
  const email = loginEmail.value.trim();
  const password = loginPassword.value;

  loginEmailInvalid.value = !email.includes('@') || email.length < 5;
  loginPasswordInvalid.value = password.length < 6;
  if (loginEmailInvalid.value || loginPasswordInvalid.value || loginLoading.value) return;

  loginLoading.value = true;
  loginTimer = window.setTimeout(() => {
    loginTimer = null;
    const result = authStore.login(email, password);
    loginLoading.value = false;

    if (result.success) {
      router.push(redirectTarget.value);
    } else {
      window.UiManager.showToast(result.message || 'Correo electrónico o contraseña no válidos', 'danger');
      loginPasswordInvalid.value = true;
    }
  }, 1000);
}

function submitRegister() {
  const name = regName.value.trim();
  const email = regEmail.value.trim();
  const password = regPassword.value;
  const confirm = regConfirmPassword.value;

  regNameInvalid.value = name === '';
  regEmailInvalid.value = !email.includes('@') || email.length < 5;
  regPasswordInvalid.value = password.length < 6;
  regConfirmInvalid.value = confirm !== password;
  if (regNameInvalid.value || regEmailInvalid.value || regPasswordInvalid.value || regConfirmInvalid.value || regLoading.value) return;

  regLoading.value = true;
  registerTimer = window.setTimeout(() => {
    registerTimer = null;
    const result = authStore.register(name, email, password);
    regLoading.value = false;

    if (result.success) {
      router.push(redirectTarget.value);
    } else {
      window.UiManager.showToast(result.message || 'No se pudo crear la cuenta', 'danger');
      regEmailInvalid.value = true;
    }
  }, 1200);
}

function openForgot() {
  forgotEmail.value = '';
  showForgot.value = true;
}

function closeForgot() {
  showForgot.value = false;
}

function submitForgot() {
  const email = forgotEmail.value.trim();
  if (!email) return;
  showForgot.value = false;
  window.UiManager.showToast(`Enlace de recuperación de contraseña enviado a ${email}`, 'success');
  forgotEmail.value = '';
}

onMounted(() => {
  if (authStore.user) {
    router.replace(redirectTarget.value);
  }
});

onBeforeUnmount(() => {
  if (loginTimer) window.clearTimeout(loginTimer);
  if (registerTimer) window.clearTimeout(registerTimer);
});
</script>

<template>
  <!-- AUTH MAIN CONTENT START -->
  <main class="container py-4">
    <div class="card border-0 shadow-lg bg-white p-4 rounded-3 auth-card">
      <!-- Nav Tabs -->
      <ul id="authTabs" class="nav nav-tabs nav-justified mb-4" role="tablist">
        <li class="nav-item" role="presentation">
          <button
            id="login-tab"
            type="button"
            class="nav-link fw-bold py-2.5 fs-6"
            :class="{ active: activeTab === 'login' }"
            role="tab"
            aria-controls="login-pane"
            :aria-selected="activeTab === 'login' ? 'true' : 'false'"
            @click="switchTab('login')"
          >
            <i class="fa-solid fa-right-to-bracket me-2 text-primary"></i> Iniciar sesión
          </button>
        </li>
        <li class="nav-item" role="presentation">
          <button
            id="register-tab"
            type="button"
            class="nav-link fw-bold py-2.5 fs-6"
            :class="{ active: activeTab === 'register' }"
            role="tab"
            aria-controls="register-pane"
            :aria-selected="activeTab === 'register' ? 'true' : 'false'"
            @click="switchTab('register')"
          >
            <i class="fa-solid fa-user-plus me-2 text-primary"></i> Registrarse
          </button>
        </li>
      </ul>

      <!-- Tab Panes -->
      <div id="authTabsContent" class="tab-content">
        <!-- PANE: SIGN IN -->
        <div v-show="activeTab === 'login'" id="login-pane" class="tab-pane" :class="{ show: activeTab === 'login', active: activeTab === 'login' }" role="tabpanel" aria-labelledby="login-tab">
          <form id="form-login" novalidate @submit.prevent="submitLogin">
            <div class="mb-3">
              <label for="loginEmail" class="form-label small fw-semibold">Correo electrónico</label>
              <input
                id="loginEmail"
                v-model="loginEmail"
                type="email"
                class="form-control"
                :class="{ 'is-invalid': loginEmailInvalid }"
                placeholder="nombre@ejemplo.com"
                required
                @input="loginEmailInvalid = false"
              >
              <div class="invalid-feedback">Ingresa un correo electrónico válido.</div>
            </div>

            <div class="mb-3">
              <div class="d-flex justify-content-between align-items-center mb-1">
                <label for="loginPassword" class="form-label small fw-semibold mb-0">Contraseña</label>
                <button type="button" class="btn btn-link p-0 small text-decoration-none js-toggle-forgot" style="font-size: 0.8rem;" @click="openForgot">¿Olvidaste tu contraseña?</button>
              </div>
              <input
                id="loginPassword"
                v-model="loginPassword"
                type="password"
                class="form-control"
                :class="{ 'is-invalid': loginPasswordInvalid }"
                placeholder="••••••••"
                required
                minlength="6"
                @input="loginPasswordInvalid = false"
              >
              <div class="invalid-feedback">La contraseña debe tener al menos 6 caracteres.</div>
            </div>

            <div class="mb-4 form-check">
              <input id="rememberMe" v-model="rememberMe" type="checkbox" class="form-check-input">
              <label class="form-check-label small text-muted" for="rememberMe">Recordar mi sesión</label>
            </div>

            <button id="btn-login" type="submit" class="btn btn-primary w-100 py-2.5 js-login-submit" :disabled="loginLoading">
              <span v-show="!loginLoading" class="js-login-btn-text">Iniciar sesión</span>
              <span v-show="loginLoading" class="spinner-border spinner-border-sm ms-2 js-login-btn-spinner" role="status" aria-hidden="true"></span>
            </button>
          </form>

          <div class="alert alert-info mt-4 mb-0 small">
            <strong>Credenciales de la cuenta de prueba:</strong><br>
            Correo electrónico: <code class="text-dark">tester@example.com</code><br>
            Contraseña: <code class="text-dark">password123</code>
          </div>
        </div>

        <!-- PANE: REGISTER -->
        <div v-show="activeTab === 'register'" id="register-pane" class="tab-pane" :class="{ show: activeTab === 'register', active: activeTab === 'register' }" role="tabpanel" aria-labelledby="register-tab">
          <form id="form-register" novalidate @submit.prevent="submitRegister">
            <div class="mb-3">
              <label for="regName" class="form-label small fw-semibold">Nombre completo</label>
              <input
                id="regName"
                v-model="regName"
                type="text"
                class="form-control"
                :class="{ 'is-invalid': regNameInvalid }"
                placeholder="p. ej., Juan Pérez"
                required
                @input="regNameInvalid = false"
              >
              <div class="invalid-feedback">Ingresa tu nombre completo.</div>
            </div>

            <div class="mb-3">
              <label for="regEmail" class="form-label small fw-semibold">Correo electrónico</label>
              <input
                id="regEmail"
                v-model="regEmail"
                type="email"
                class="form-control"
                :class="{ 'is-invalid': regEmailInvalid }"
                placeholder="nombre@ejemplo.com"
                required
                @input="regEmailInvalid = false"
              >
              <div class="invalid-feedback">Ingresa un correo electrónico válido.</div>
            </div>

            <div class="mb-3">
              <label for="regPassword" class="form-label small fw-semibold">Contraseña</label>
              <input
                id="regPassword"
                v-model="regPassword"
                type="password"
                class="form-control"
                :class="{ 'is-invalid': regPasswordInvalid }"
                placeholder="••••••••"
                required
                minlength="6"
                @input="regPasswordInvalid = false"
              >
              <div class="invalid-feedback">La contraseña debe tener al menos 6 caracteres.</div>
            </div>

            <div class="mb-4">
              <label for="regConfirmPassword" class="form-label small fw-semibold">Confirmar contraseña</label>
              <input
                id="regConfirmPassword"
                v-model="regConfirmPassword"
                type="password"
                class="form-control"
                :class="{ 'is-invalid': regConfirmInvalid }"
                placeholder="••••••••"
                required
                minlength="6"
                @input="regConfirmInvalid = false"
              >
              <div class="invalid-feedback">La contraseña de confirmación debe coincidir con el campo anterior.</div>
            </div>

            <button id="btn-register-submit" type="submit" class="btn btn-primary w-100 py-2.5 js-register-submit" :disabled="regLoading">
              <span v-show="!regLoading" class="js-reg-btn-text">Crear cuenta</span>
              <span v-show="regLoading" class="spinner-border spinner-border-sm ms-2 js-reg-btn-spinner" role="status" aria-hidden="true"></span>
            </button>
          </form>
        </div>
      </div>
    </div>

    <!-- Modal: Forgot Password recovery simulate -->
    <div
      v-if="showForgot"
      id="forgotModal"
      class="modal fade show d-block"
      tabindex="-1"
      role="dialog"
      aria-modal="true"
      aria-labelledby="forgotModalLabel"
      style="background: rgba(15, 23, 42, 0.55);"
      @click.self="closeForgot"
    >
      <div class="modal-dialog modal-dialog-centered" style="max-width: 400px;">
        <div class="modal-content">
          <div class="modal-header border-bottom-0 pb-0">
            <h3 id="forgotModalLabel" class="modal-title h5 fw-bold">Restablecer contraseña</h3>
            <button type="button" class="btn-close" aria-label="Cerrar" @click="closeForgot"></button>
          </div>
          <form class="js-forgot-form" @submit.prevent="submitForgot">
            <div class="modal-body">
              <p class="text-muted small">Ingresa tu correo electrónico y te enviaremos un enlace seguro para restablecer la contraseña de tu cuenta.</p>
              <div class="mb-3">
                <label for="forgotEmail" class="form-label small fw-semibold">Correo electrónico</label>
                <input id="forgotEmail" v-model="forgotEmail" type="email" class="form-control" placeholder="nombre@ejemplo.com" required>
              </div>
            </div>
            <div class="modal-footer border-top-0 pt-0">
              <button type="button" class="btn btn-sm btn-outline-secondary" @click="closeForgot">Cancelar</button>
              <button type="submit" class="btn btn-sm btn-primary py-2 px-3">Enviar enlace</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </main>
  <!-- AUTH MAIN CONTENT END -->
</template>
