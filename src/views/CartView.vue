<script setup>
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import EmptyState from '../components/EmptyState.vue';
import { useAuthStore } from '../stores/auth.js';
import { useCartStore } from '../stores/cart.js';

const router = useRouter();
const authStore = useAuthStore();
const cartStore = useCartStore();

const promoInput = ref(cartStore.promoCode || '');
const promoMessage = ref(null);

const items = computed(() => cartStore.items);
const totals = computed(() => cartStore.totals);

function specEntries(specs) {
  return Object.entries(specs || {});
}

function updateQuantity(item, delta) {
  cartStore.updateQuantity(item.id, Number(item.quantity) + delta, item.selectedSpecs);
}

function removeItem(item) {
  cartStore.removeItem(item.id, item.selectedSpecs);
}

function applyPromo() {
  const code = promoInput.value.trim().toUpperCase();

  if (code === 'SAVE10' || code === 'WELCOME5') {
    cartStore.applyPromoCode(code);
    promoMessage.value = { type: 'success', text: `¡Código promocional "${code}" aplicado correctamente!` };
    window.UiManager.showToast(`Cupón promocional "${code}" aplicado`, 'success');
  } else if (code === '') {
    cartStore.clearPromo();
    promoMessage.value = null;
  } else {
    cartStore.clearPromo();
    promoMessage.value = { type: 'danger', text: 'Código promocional no válido. Prueba SAVE10 o WELCOME5.' };
    window.UiManager.showToast('Código promocional no válido', 'danger');
  }
}

function proceedToCheckout() {
  if (cartStore.isEmpty) return;

  if (authStore.user) {
    if (cartStore.promoCode) {
      try { sessionStorage.setItem('cf_active_promo', cartStore.promoCode); } catch (error) { /* sin almacenamiento */ }
    } else {
      try { sessionStorage.removeItem('cf_active_promo'); } catch (error) { /* sin almacenamiento */ }
    }
    router.push('/checkout.html');
  } else {
    window.UiManager.showToast('Inicia sesión para continuar con el pago', 'warning');
    window.setTimeout(() => {
      router.push({ path: '/auth.html', query: { redirect: 'checkout.html' } });
    }, 800);
  }
}
</script>

<template>
  <!-- BREADCRUMBS START -->
  <div class="container mt-4 mb-3">
    <nav aria-label="Ruta de navegación">
      <ol class="breadcrumb">
        <li class="breadcrumb-item"><router-link to="/">Inicio</router-link></li>
        <li class="breadcrumb-item active" aria-current="page">Carrito de compras</li>
      </ol>
    </nav>
  </div>
  <!-- BREADCRUMBS END -->

  <!-- CART WRAPPER START -->
  <main class="container mb-5">
    <h1 class="h2 mb-4">Tu carrito de compras</h1>

    <div class="row g-4">
      <!-- Left Column: Cart items -->
      <section class="col-lg-8">
        <div class="card border-0 shadow-sm bg-white p-3 rounded-3 mb-4">
          <div id="cart-items-feed">
            <EmptyState
              v-if="items.length === 0"
              message="Tu carrito de compras está vacío. ¡Explora nuestro catálogo y agrega artículos a tu lista!"
              icon-class="fa-basket-shopping"
            />

            <template v-else>
              <div
                v-for="(item, idx) in items"
                :key="item.id + '-' + JSON.stringify(item.selectedSpecs || {})"
                class="row align-items-center g-3 py-3 border-bottom"
                :class="{ 'border-bottom-0': idx === items.length - 1 }"
              >
                <!-- Image -->
                <div class="col-3 col-md-2 text-center">
                  <router-link :to="{ path: '/product.html', query: { id: item.id } }">
                    <img :src="item.image" :alt="item.title" class="img-fluid rounded border p-1" style="max-height: 80px; object-fit: contain;">
                  </router-link>
                </div>

                <!-- Title & Specs -->
                <div class="col-9 col-md-4">
                  <span class="text-muted small text-uppercase font-heading">{{ item.brand }}</span>
                  <router-link :to="{ path: '/product.html', query: { id: item.id } }">
                    <h3 class="h6 mb-1 text-dark text-truncate">{{ item.title }}</h3>
                  </router-link>
                  <div class="text-muted small">
                    <template v-if="specEntries(item.selectedSpecs).length">
                      <template v-for="([key, value], specIdx) in specEntries(item.selectedSpecs)" :key="key">
                        <strong>{{ key }}:</strong> {{ value }}<span v-if="specIdx < specEntries(item.selectedSpecs).length - 1"> | </span>
                      </template>
                    </template>
                    <template v-else>Edición estándar</template>
                  </div>
                </div>

                <!-- Price -->
                <div class="col-4 col-md-2 text-md-center">
                  <span class="text-dark fw-bold">${{ item.price }}</span>
                </div>

                <!-- Quantity selector -->
                <div class="col-5 col-md-2 d-flex justify-content-center">
                  <div class="d-flex align-items-center border rounded-3 bg-light px-2" style="height: 36px; width: 100px; justify-content: space-between;">
                    <button class="btn btn-link text-dark p-0 border-0 js-cart-minus" type="button" aria-label="Disminuir cantidad" @click="updateQuantity(item, -1)">
                      <i class="fa-solid fa-minus fa-xs"></i>
                    </button>
                    <span class="fw-bold small">{{ item.quantity }}</span>
                    <button class="btn btn-link text-dark p-0 border-0 js-cart-plus" type="button" aria-label="Aumentar cantidad" @click="updateQuantity(item, 1)">
                      <i class="fa-solid fa-plus fa-xs"></i>
                    </button>
                  </div>
                </div>

                <!-- Item Subtotal / Trash -->
                <div class="col-3 col-md-2 text-end d-flex align-items-center justify-content-end gap-3">
                  <span class="text-dark fw-bold">${{ item.price * item.quantity }}</span>
                  <button class="btn btn-sm btn-link text-danger border-0 p-0 js-cart-remove" type="button" aria-label="Eliminar artículo" @click="removeItem(item)">
                    <i class="fa-solid fa-trash-can fa-lg"></i>
                  </button>
                </div>
              </div>
            </template>
          </div>
        </div>
      </section>

      <!-- Right Column: Summary Card -->
      <section class="col-lg-4">
        <div class="card border-0 shadow-sm bg-white p-4 rounded-3 mb-4">
          <h2 class="h5 mb-3 border-bottom pb-2">Resumen del pedido</h2>

          <div class="d-flex justify-content-between mb-2 small text-muted">
            <span>Subtotal</span>
            <span id="summary-subtotal">${{ totals.subtotal.toFixed(2) }}</span>
          </div>

          <div class="d-flex justify-content-between mb-2 small text-muted">
            <span>Envío estimado</span>
            <span id="summary-shipping">{{ totals.shipping === 0 ? 'Envío gratis' : '$' + totals.shipping.toFixed(2) }}</span>
          </div>

          <div class="d-flex justify-content-between mb-2 small text-muted">
            <span>Impuesto de ventas (10%)</span>
            <span id="summary-tax">${{ totals.tax.toFixed(2) }}</span>
          </div>

          <div v-if="totals.discount > 0" class="d-flex justify-content-between mb-2 small text-success js-discount-row">
            <span>Descuento promocional (<span class="js-active-promo-code">{{ cartStore.promoCode }}</span>)</span>
            <span id="summary-discount">-${{ totals.discount.toFixed(2) }}</span>
          </div>

          <div class="d-flex justify-content-between border-top pt-3 mb-4 fw-bold text-dark fs-5">
            <span>Total</span>
            <span id="summary-total">${{ totals.total.toFixed(2) }}</span>
          </div>

          <!-- Promo Code entry -->
          <div class="mb-4">
            <label for="promoCodeInput" class="form-label small fw-semibold text-muted">Código promocional</label>
            <div class="input-group input-group-sm">
              <input
                id="promoCodeInput"
                v-model="promoInput"
                type="text"
                class="form-control js-promo-input"
                placeholder="Prueba SAVE10 o WELCOME5"
                @keydown.enter.prevent="applyPromo"
              >
              <button class="btn btn-outline-primary js-apply-promo-btn" type="button" @click="applyPromo">Aplicar</button>
            </div>
            <div
              v-if="promoMessage"
              class="small mt-1 js-promo-success-msg"
              :class="promoMessage.type === 'success' ? 'text-success' : 'text-danger'"
            >
              {{ promoMessage.text }}
            </div>
          </div>

          <!-- Checkout Redirect -->
          <button
            id="btn-proceed-checkout"
            type="button"
            class="btn btn-primary w-100 py-2.5 js-checkout-redirect-btn"
            :disabled="items.length === 0"
            @click="proceedToCheckout"
          >
            Proceder al pago <i class="fa-solid fa-arrow-right ms-2"></i>
          </button>

          <div class="text-center mt-3">
            <router-link to="/catalog.html" class="small text-muted text-decoration-none"><i class="fa-solid fa-angle-left me-1"></i> Seguir comprando</router-link>
          </div>
        </div>

        <div class="alert alert-light border border-slate-200 small">
          <h3 class="h6 fw-bold"><i class="fa-solid fa-gift text-primary me-2"></i> Ofertas promocionales disponibles</h3>
          <ul class="mb-0 ps-3 mt-2 text-muted">
            <li><strong>SAVE10</strong>: Obtén 10% de descuento en el subtotal de los artículos.</li>
            <li><strong>WELCOME5</strong>: Obtén $5.00 de descuento en el total del pedido.</li>
          </ul>
        </div>
      </section>
    </div>
  </main>
  <!-- CART WRAPPER END -->
</template>
