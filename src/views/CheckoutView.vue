<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth.js';
import { useCartStore } from '../stores/cart.js';
import { useCheckoutStore } from '../stores/checkout.js';

const router = useRouter();
const authStore = useAuthStore();
const cartStore = useCartStore();
const checkoutStore = useCheckoutStore();

const ready = ref(false);
const step = ref(1);
const showSaved = ref(false);
const selectedAddressId = ref(null);
const shippingAddress = ref(null);
const shippingMethod = ref('Entrega estándar');
const paymentMethod = ref('Tarjeta de crédito');
const promoCode = ref('');
const addressValidated = ref(false);
const paymentValidated = ref(false);
const placing = ref(false);
const orderSuccess = ref(false);
const successOrder = ref(null);

const form = reactive({
  shipName: '',
  shipPhone: '',
  shipStreet: '',
  shipCity: '',
  shipState: '',
  shipZip: '',
  saveAddress: false,
  ccName: '',
  ccNum: '',
  ccExpiry: '',
  ccCvv: ''
});

let redirectTimer = null;
let orderTimer = null;

const user = computed(() => authStore.user);
const addresses = computed(() => authStore.addresses);
const items = computed(() => cartStore.items);

const subtotal = computed(() => items.value.reduce((sum, item) => sum + item.price * item.quantity, 0));
const shippingCost = computed(() => {
  if (shippingMethod.value === 'Entrega exprés') return 25;
  return subtotal.value > 150 ? 0 : 15;
});
const tax = computed(() => parseFloat((subtotal.value * 0.1).toFixed(2)));
const discount = computed(() => {
  if (promoCode.value === 'SAVE10') return parseFloat((subtotal.value * 0.1).toFixed(2));
  if (promoCode.value === 'WELCOME5') return 5;
  return 0;
});
const total = computed(() => Math.max(0, parseFloat((subtotal.value + shippingCost.value + tax.value - discount.value).toFixed(2))));
const standardCostLabel = computed(() => (subtotal.value > 150 ? 'Gratis' : '$15.00'));
const progressWidth = computed(() => `${((step.value - 1) / 2) * 100}%`);

const reviewNameText = computed(() => form.shipName.trim() || (user.value && user.value.name) || '');
const reviewPhoneText = computed(() => form.shipPhone.trim() || (user.value && user.value.phone) || '');

function selectAddress(address) {
  selectedAddressId.value = address.id;
  shippingAddress.value = { ...address };
}

function useNewAddress() {
  showSaved.value = false;
  shippingAddress.value = null;
  addressValidated.value = false;
  if (!form.shipName) form.shipName = (user.value && user.value.name) || '';
  if (!form.shipPhone) form.shipPhone = (user.value && user.value.phone) || '';
}

function useSavedAddress() {
  if (addresses.value.length === 0) return;
  showSaved.value = true;
  addressValidated.value = false;
  const chosen = addresses.value.find((addr) => addr.id === selectedAddressId.value) || addresses.value[0];
  selectAddress(chosen);
}

function initCheckout() {
  try {
    promoCode.value = sessionStorage.getItem('cf_active_promo') || '';
  } catch (error) {
    promoCode.value = '';
  }

  if (addresses.value.length > 0) {
    showSaved.value = true;
    const preferred = addresses.value.find((addr) => addr.isDefault) || addresses.value[0];
    selectAddress(preferred);
  } else {
    showSaved.value = false;
    useNewAddress();
  }
}

function validateStep(currentStep) {
  if (currentStep === 1) {
    if (!showSaved.value) {
      const requiredFields = ['shipName', 'shipPhone', 'shipStreet', 'shipCity', 'shipState', 'shipZip'];
      const complete = requiredFields.every((field) => form[field].trim() !== '');
      addressValidated.value = true;
      if (!complete) {
        window.UiManager.showToast('Completa todos los campos de envío obligatorios', 'warning');
        return false;
      }

      shippingAddress.value = {
        street: form.shipStreet.trim(),
        city: form.shipCity.trim(),
        state: form.shipState.trim(),
        zip: form.shipZip.trim(),
        country: 'Estados Unidos'
      };

      if (form.saveAddress) {
        authStore.saveAddress({
          title: 'Dirección guardada',
          street: shippingAddress.value.street,
          city: shippingAddress.value.city,
          state: shippingAddress.value.state,
          zip: shippingAddress.value.zip,
          country: shippingAddress.value.country,
          isDefault: addresses.value.length === 0
        });
      }
    } else if (!shippingAddress.value) {
      window.UiManager.showToast('Selecciona una dirección de envío', 'warning');
      return false;
    }
    return true;
  }

  if (currentStep === 2) {
    const requiredFields = ['ccName', 'ccNum', 'ccExpiry', 'ccCvv'];
    const complete = requiredFields.every((field) => form[field].trim() !== '');
    paymentValidated.value = true;
    if (!complete) {
      window.UiManager.showToast('Completa todos los datos requeridos de la tarjeta', 'warning');
      return false;
    }
    paymentMethod.value = `Tarjeta de crédito (•••• ${form.ccNum.trim().slice(-4)})`;
    return true;
  }

  return true;
}

function navigateToStep(target) {
  step.value = target;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function goToStep(target) {
  if (target === step.value) return;
  if (target > step.value && !validateStep(step.value)) return;
  navigateToStep(target);
}

function placeOrder() {
  if (placing.value) return;
  placing.value = true;
  window.UiManager.showToast('Procesando tu pedido...', 'info');

  orderTimer = window.setTimeout(() => {
    orderTimer = null;
    const currentAddress = shippingAddress.value;
    const result = checkoutStore.placeOrder({
      shippingAddress: currentAddress,
      shippingMethod: shippingMethod.value,
      paymentMethod: paymentMethod.value,
      promoCode: promoCode.value
    });
    placing.value = false;

    if (result.success) {
      const deliveryDays = shippingMethod.value === 'Entrega exprés' ? 1 : 4;
      const deliveryDate = new Date();
      deliveryDate.setDate(deliveryDate.getDate() + deliveryDays);
      successOrder.value = {
        orderNumber: result.orderNumber,
        expectedDelivery: deliveryDate.toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' }),
        shippingAddress: `${currentAddress.street}, ${currentAddress.city}, ${currentAddress.state} ${currentAddress.zip}`
      };
      orderSuccess.value = true;
      cartStore.clearPromo();
      try { sessionStorage.removeItem('cf_active_promo'); } catch (error) { /* sin almacenamiento */ }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.UiManager.showToast(result.message || 'No se pudo completar el pedido.', 'danger');
    }
  }, 1500);
}

onMounted(() => {
  if (!authStore.user) {
    router.replace({ path: '/auth.html', query: { redirect: 'checkout.html' } });
    return;
  }
  if (cartStore.items.length === 0) {
    window.UiManager.showToast('Tu carrito está vacío. Agrega productos para finalizar la compra.', 'warning');
    redirectTimer = window.setTimeout(() => {
      router.replace('/cart.html');
    }, 1200);
    return;
  }
  initCheckout();
  ready.value = true;
});

onBeforeUnmount(() => {
  if (redirectTimer) window.clearTimeout(redirectTimer);
  if (orderTimer) window.clearTimeout(orderTimer);
});
</script>

<template>
  <main class="container my-4 pb-5">
    <div v-if="!ready && !orderSuccess" class="text-center py-5">
      <span class="spinner-border text-primary" role="status" aria-hidden="true"></span>
      <p class="text-muted small mt-3 mb-0">Preparando tu compra...</p>
    </div>

    <template v-if="ready">
      <!-- STEP PROGRESS NODES -->
      <div v-show="!orderSuccess" id="checkout-progress-wrapper" class="checkout-steps py-2">
        <div id="step-progress-bar" class="checkout-step-progress" :style="{ width: progressWidth }"></div>
        <div id="step-node-1" class="checkout-step-node" :class="{ active: step === 1, completed: step > 1 }">
          <div class="step-number">1</div>
          <span class="step-label">Envío</span>
        </div>
        <div id="step-node-2" class="checkout-step-node" :class="{ active: step === 2, completed: step > 2 }">
          <div class="step-number">2</div>
          <span class="step-label">Pago</span>
        </div>
        <div id="step-node-3" class="checkout-step-node" :class="{ active: step === 3 }">
          <div class="step-number">3</div>
          <span class="step-label">Revisión</span>
        </div>
      </div>

      <!-- MAIN GRID -->
      <div v-show="!orderSuccess" id="checkout-main-grid" class="row g-4">
        <!-- Left Column: Step Panels -->
        <section class="col-lg-8">
          <!-- STEP 1: SHIPPING PANEL -->
          <div v-show="step === 1" id="panel-shipping" class="card border-0 shadow-sm bg-white p-4 rounded-3 mb-4 js-step-panel">
            <h2 class="h4 mb-4 border-bottom pb-2">Información de envío</h2>

            <!-- Select Saved Address Option -->
            <div v-show="showSaved" id="saved-addresses-block" class="mb-4">
              <label class="form-label small fw-bold text-muted text-uppercase mb-3">Direcciones guardadas</label>
              <div id="saved-addresses-list" class="row g-3">
                <div v-for="addr in addresses" :key="addr.id" class="col-md-6">
                  <div
                    class="card p-3 border h-100 position-relative address-select-card cursor-pointer js-addr-card"
                    :class="{ 'border-primary bg-light-subtle': selectedAddressId === addr.id }"
                    :data-id="addr.id"
                    @click="selectAddress(addr)"
                  >
                    <div class="form-check">
                      <input
                        :id="'addr-' + addr.id"
                        class="form-check-input js-addr-radio"
                        type="radio"
                        name="addrRadio"
                        :value="addr.id"
                        :checked="selectedAddressId === addr.id"
                        @change="selectAddress(addr)"
                      >
                      <label class="form-check-label fw-bold text-dark small" :for="'addr-' + addr.id">{{ addr.title }}</label>
                    </div>
                    <div class="small text-muted mt-2">
                      <span class="d-block">{{ addr.street }}</span>
                      <span class="d-block">{{ addr.city }}, {{ addr.state }} {{ addr.zip }}</span>
                      <span class="d-block">{{ addr.country }}</span>
                    </div>
                  </div>
                </div>
              </div>
              <div class="mt-3">
                <button class="btn btn-sm btn-outline-primary js-use-new-address-btn" type="button" @click="useNewAddress">
                  <i class="fa-solid fa-plus me-1"></i> Agregar nueva dirección
                </button>
              </div>
            </div>

            <!-- Address Form -->
            <form id="form-address" v-show="!showSaved" novalidate :class="{ 'was-validated': addressValidated }" @submit.prevent="goToStep(2)">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <span v-if="!showSaved" class="small text-muted">Ingresa los datos de entrega para este pedido.</span>
                <button
                  v-if="!showSaved && addresses.length > 0"
                  type="button"
                  class="btn btn-sm btn-link text-decoration-none p-0 js-use-saved-address-btn"
                  @click="useSavedAddress"
                >
                  <i class="fa-solid fa-map-pin me-1"></i> Usar una dirección guardada
                </button>
              </div>
              <div class="row g-3">
                <div class="col-md-6">
                  <label for="shipName" class="form-label small fw-semibold">Nombre completo del destinatario</label>
                  <input id="shipName" v-model="form.shipName" type="text" class="form-control" required>
                  <div class="invalid-feedback">Ingresa el nombre del destinatario.</div>
                </div>
                <div class="col-md-6">
                  <label for="shipPhone" class="form-label small fw-semibold">Número de teléfono de contacto</label>
                  <input id="shipPhone" v-model="form.shipPhone" type="tel" class="form-control" placeholder="p. ej., +1 (555) 000-0000" required>
                  <div class="invalid-feedback">Ingresa un número de teléfono.</div>
                </div>
                <div class="col-12">
                  <label for="shipStreet" class="form-label small fw-semibold">Dirección</label>
                  <input id="shipStreet" v-model="form.shipStreet" type="text" class="form-control" placeholder="Depto., suite, nombre de la calle" required>
                  <div class="invalid-feedback">Ingresa la dirección de entrega.</div>
                </div>
                <div class="col-md-4">
                  <label for="shipCity" class="form-label small fw-semibold">Ciudad</label>
                  <input id="shipCity" v-model="form.shipCity" type="text" class="form-control" required>
                  <div class="invalid-feedback">Ingresa una ciudad.</div>
                </div>
                <div class="col-md-4">
                  <label for="shipState" class="form-label small fw-semibold">Estado / Región</label>
                  <input id="shipState" v-model="form.shipState" type="text" class="form-control" required>
                  <div class="invalid-feedback">Ingresa un estado.</div>
                </div>
                <div class="col-md-4">
                  <label for="shipZip" class="form-label small fw-semibold">Código postal</label>
                  <input id="shipZip" v-model="form.shipZip" type="text" class="form-control" required>
                  <div class="invalid-feedback">Ingresa un código postal.</div>
                </div>
              </div>

              <div class="form-check mt-3">
                <input id="saveAddressCheckbox" v-model="form.saveAddress" class="form-check-input" type="checkbox">
                <label class="form-check-label small text-muted" for="saveAddressCheckbox">Guardar esta dirección en la configuración de mi perfil</label>
              </div>
            </form>

            <!-- Shipping methods choice -->
            <div class="mt-4 pt-4 border-top">
              <h3 class="h6 fw-bold mb-3">Velocidad de envío</h3>
              <div class="form-check p-3 border rounded-3 mb-2 bg-light d-flex align-items-center">
                <input id="speedStandard" v-model="shippingMethod" class="form-check-input ms-0 me-3" type="radio" name="shippingSpeed" value="Entrega estándar">
                <label class="form-check-label w-100" for="speedStandard">
                  <div class="d-flex justify-content-between align-items-center">
                    <div>
                      <strong class="d-block text-dark">Entrega estándar</strong>
                      <span class="text-muted small">Entrega en 3 a 5 días hábiles</span>
                    </div>
                    <span class="fw-bold text-success js-shipping-cost-label">{{ standardCostLabel }}</span>
                  </div>
                </label>
              </div>
              <div class="form-check p-3 border rounded-3 bg-light d-flex align-items-center">
                <input id="speedExpress" v-model="shippingMethod" class="form-check-input ms-0 me-3" type="radio" name="shippingSpeed" value="Entrega exprés">
                <label class="form-check-label w-100" for="speedExpress">
                  <div class="d-flex justify-content-between align-items-center">
                    <div>
                      <strong class="d-block text-dark">Entrega exprés</strong>
                      <span class="text-muted small">Entrega garantizada al día siguiente</span>
                    </div>
                    <span class="fw-bold text-dark">+$25.00</span>
                  </div>
                </label>
              </div>
            </div>

            <div class="d-flex justify-content-end mt-4 pt-3 border-top">
              <button class="btn btn-primary px-4 py-2 js-btn-goto-step" type="button" data-target="2" @click="goToStep(2)">
                Continuar al pago <i class="fa-solid fa-arrow-right ms-2"></i>
              </button>
            </div>
          </div>

          <!-- STEP 2: PAYMENT PANEL -->
          <div v-show="step === 2" id="panel-payment" class="card border-0 shadow-sm bg-white p-4 rounded-3 mb-4 js-step-panel">
            <h2 class="h4 mb-4 border-bottom pb-2">Datos de pago</h2>

            <form id="form-payment" novalidate :class="{ 'was-validated': paymentValidated }" @submit.prevent="goToStep(3)">
              <div class="row g-3">
                <div class="col-12">
                  <label for="ccName" class="form-label small fw-semibold">Nombre en la tarjeta</label>
                  <input id="ccName" v-model="form.ccName" type="text" class="form-control" placeholder="p. ej., Juan Pérez" required>
                  <div class="invalid-feedback">Ingresa el nombre del titular de la tarjeta.</div>
                </div>
                <div class="col-12">
                  <label for="ccNum" class="form-label small fw-semibold">Número de tarjeta de crédito</label>
                  <div class="input-group has-validation">
                    <span class="input-group-text"><i class="fa-regular fa-credit-card"></i></span>
                    <input id="ccNum" v-model="form.ccNum" type="text" class="form-control" placeholder="1111-2222-3333-4444" required>
                    <div class="invalid-feedback">Ingresa un número de tarjeta de crédito válido.</div>
                  </div>
                </div>
                <div class="col-md-6">
                  <label for="ccExpiry" class="form-label small fw-semibold">Fecha de vencimiento</label>
                  <input id="ccExpiry" v-model="form.ccExpiry" type="text" class="form-control" placeholder="MM/AA" required>
                  <div class="invalid-feedback">Se requiere vencimiento MM/AA.</div>
                </div>
                <div class="col-md-6">
                  <label for="ccCvv" class="form-label small fw-semibold">Código CVV</label>
                  <input id="ccCvv" v-model="form.ccCvv" type="password" class="form-control" placeholder="•••" maxlength="4" required>
                  <div class="invalid-feedback">Se requiere un código de seguridad de 3 o 4 dígitos.</div>
                </div>
              </div>
            </form>

            <div class="d-flex justify-content-between mt-4 pt-3 border-top">
              <button class="btn btn-outline-secondary px-4 py-2 js-btn-goto-step" type="button" data-target="1" @click="goToStep(1)">
                <i class="fa-solid fa-arrow-left me-2"></i> Volver
              </button>
              <button class="btn btn-primary px-4 py-2 js-btn-goto-step" type="button" data-target="3" @click="goToStep(3)">
                Revisar pedido <i class="fa-solid fa-arrow-right ms-2"></i>
              </button>
            </div>
          </div>

          <!-- STEP 3: REVIEW PANEL -->
          <div v-show="step === 3" id="panel-review" class="card border-0 shadow-sm bg-white p-4 rounded-3 mb-4 js-step-panel">
            <h2 class="h4 mb-4 border-bottom pb-2">Revisión final</h2>

            <!-- Information Preview Cards -->
            <div class="row g-3 mb-4">
              <div class="col-md-6">
                <div class="border p-3 rounded bg-light h-100">
                  <h3 class="h6 fw-bold text-uppercase text-muted mb-2">Destino de entrega</h3>
                  <div id="review-shipping-details">
                    <strong>{{ reviewNameText }}</strong><br>
                    <template v-if="shippingAddress">
                      {{ shippingAddress.street }}<br>
                      {{ shippingAddress.city }}, {{ shippingAddress.state }} {{ shippingAddress.zip }}<br>
                    </template>
                    <span v-if="reviewPhoneText">Teléfono: {{ reviewPhoneText }}</span>
                  </div>
                </div>
              </div>
              <div class="col-md-6">
                <div class="border p-3 rounded bg-light h-100">
                  <h3 class="h6 fw-bold text-uppercase text-muted mb-2">Método y pago</h3>
                  <div id="review-method-details">
                    <strong>Velocidad:</strong> {{ shippingMethod }}<br>
                    <strong>Método:</strong> {{ paymentMethod }}
                  </div>
                </div>
              </div>
            </div>

            <!-- Items Preview Table -->
            <h3 class="h6 fw-bold text-muted text-uppercase mb-3">Artículos del pedido</h3>
            <div class="table-responsive border-bottom mb-4">
              <table class="table table-sm align-middle">
                <thead>
                  <tr>
                    <th scope="col" class="py-2 text-muted border-0">Artículo</th>
                    <th scope="col" class="py-2 text-muted border-0 text-center">Cant.</th>
                    <th scope="col" class="py-2 text-muted border-0 text-end">Precio</th>
                  </tr>
                </thead>
                <tbody id="review-items-table">
                  <tr v-for="item in items" :key="item.id + '-' + JSON.stringify(item.selectedSpecs || {})">
                    <td class="py-2 border-0 small">
                      <strong class="text-dark">{{ item.title }}</strong>
                      <span class="d-block text-muted" style="font-size:0.75rem;">Color: {{ (item.selectedSpecs && item.selectedSpecs.Color) || 'Estándar' }}</span>
                    </td>
                    <td class="py-2 border-0 text-center small">{{ item.quantity }}</td>
                    <td class="py-2 border-0 text-end fw-bold small">${{ item.price * item.quantity }}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="d-flex justify-content-between">
              <button class="btn btn-outline-secondary px-4 py-2 js-btn-goto-step" type="button" data-target="2" @click="goToStep(2)">
                <i class="fa-solid fa-arrow-left me-2"></i> Volver
              </button>
              <button id="btn-place-order" type="button" class="btn btn-success px-5 py-2.5 js-btn-place-order" :disabled="placing" @click="placeOrder">
                <span v-show="!placing" class="js-place-order-text">Realizar pedido <i class="fa-solid fa-circle-check ms-2"></i></span>
                <span v-show="placing" class="spinner-border spinner-border-sm ms-2 js-place-order-spinner" role="status" aria-hidden="true"></span>
              </button>
            </div>
          </div>
        </section>

        <!-- Right Column: Order Totals Summary -->
        <section class="col-lg-4">
          <div class="card border-0 shadow-sm bg-white p-4 rounded-3 position-sticky" style="top: 100px;">
            <h2 class="h5 mb-3 border-bottom pb-2">Resumen de precios del pedido</h2>

            <div class="d-flex justify-content-between mb-2 small text-muted">
              <span>Subtotal</span>
              <span id="checkout-subtotal">${{ subtotal.toFixed(2) }}</span>
            </div>

            <div class="d-flex justify-content-between mb-2 small text-muted">
              <span>Envío</span>
              <span id="checkout-shipping">{{ shippingCost === 0 ? 'Envío gratis' : '$' + shippingCost.toFixed(2) }}</span>
            </div>

            <div class="d-flex justify-content-between mb-2 small text-muted">
              <span>Impuesto de ventas (10%)</span>
              <span id="checkout-tax">${{ tax.toFixed(2) }}</span>
            </div>

            <div v-if="discount > 0" class="d-flex justify-content-between mb-2 small text-success js-discount-row">
              <span>Descuento (<span class="js-active-promo-code">{{ promoCode }}</span>)</span>
              <span id="checkout-discount">-${{ discount.toFixed(2) }}</span>
            </div>

            <div class="d-flex justify-content-between border-top pt-3 fw-bold text-dark fs-5">
              <span>Total</span>
              <span id="checkout-total">${{ total.toFixed(2) }}</span>
            </div>
          </div>
        </section>
      </div>

      <!-- ORDER CONFIRMATION VIEW (SUCCESS STATE) -->
      <div v-if="orderSuccess && successOrder" id="checkout-success-grid" class="max-width-700 mx-auto text-center py-5">
        <div class="card border-0 shadow-lg p-5 rounded-3 bg-white">
          <div class="mb-4 text-center">
            <div class="d-inline-flex align-items-center justify-content-center bg-success-subtle text-success rounded-circle" style="width: 80px; height: 80px;">
              <i class="fa-solid fa-circle-check fa-3x"></i>
            </div>
          </div>

          <h2 class="h3 fw-bold text-dark">¡Pedido confirmado!</h2>
          <p class="text-muted mt-2">Gracias por tu compra. Estamos procesando tu entrega.</p>

          <div class="card p-3 border-dashed rounded bg-light my-4 text-start">
            <div class="row g-2 small">
              <div class="col-sm-6">
                <span class="text-muted d-block">Número de pedido de la factura</span>
                <strong id="success-order-num" class="text-dark fs-6">{{ successOrder.orderNumber }}</strong>
              </div>
              <div class="col-sm-6">
                <span class="text-muted d-block">Entrega estimada</span>
                <strong id="success-expected-delivery" class="text-dark fs-6">{{ successOrder.expectedDelivery }}</strong>
              </div>
              <div class="col-12 mt-2 pt-2 border-top">
                <span class="text-muted d-block">Detalles de la dirección de envío</span>
                <strong id="success-shipping-address" class="text-dark">{{ successOrder.shippingAddress }}</strong>
              </div>
            </div>
          </div>

          <div class="d-flex justify-content-center gap-3 flex-wrap">
            <router-link :to="{ path: '/dashboard.html', query: { tab: 'orders' } }" class="btn btn-primary px-4 py-2.5">Ver historial de pedidos</router-link>
            <router-link to="/catalog.html" class="btn btn-outline-secondary px-4 py-2.5">Volver a la tienda</router-link>
          </div>
        </div>
      </div>
    </template>
  </main>
</template>
