<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import EmptyState from '../components/EmptyState.vue';
import ProductCard from '../components/ProductCard.vue';
import { useAuthStore } from '../stores/auth.js';
import { useCatalogStore } from '../stores/catalog.js';
import { useCheckoutStore } from '../stores/checkout.js';
import { useWishlistStore } from '../stores/wishlist.js';

const VALID_TABS = ['profile', 'orders', 'addresses', 'wishlist'];
const STATUS_LABELS = { Processing: 'En proceso', 'En proceso': 'En proceso' };
const SHIPPING_LABELS = {
  'Standard Delivery': 'Entrega estándar',
  'Express Delivery': 'Entrega exprés',
  'Entrega estándar': 'Entrega estándar',
  'Entrega exprés': 'Entrega exprés'
};
const COUNTRY_LABELS = { 'United States': 'Estados Unidos', 'Estados Unidos': 'Estados Unidos' };

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const catalogStore = useCatalogStore();
const checkoutStore = useCheckoutStore();
const wishlistStore = useWishlistStore();

const ready = ref(false);
const activeTab = ref(VALID_TABS.includes(route.query.tab) ? route.query.tab : 'profile');

const profileName = ref('');
const profilePhone = ref('');

const showAddressForm = ref(false);
const addressFormValidated = ref(false);
const addressForm = reactive({
  title: '',
  street: '',
  city: '',
  state: '',
  zip: '',
  isDefault: false
});

const user = computed(() => authStore.user);
const addresses = computed(() => authStore.addresses);
const orders = computed(() => (user.value ? checkoutStore.userOrders(user.value.email) : []));
const wishlistProducts = computed(() => wishlistStore.ids.map((id) => catalogStore.productById(id)).filter(Boolean));

function syncProfile() {
  if (!user.value) return;
  profileName.value = user.value.name || '';
  profilePhone.value = user.value.phone || '';
}

function selectTab(tab) {
  if (!VALID_TABS.includes(tab)) return;
  activeTab.value = tab;
  const query = { ...route.query, tab };
  router.replace({ path: '/dashboard.html', query });
}

function submitProfile() {
  const name = profileName.value.trim();
  const phone = profilePhone.value.trim();
  if (!name) {
    window.UiManager.showToast('Ingresa tu nombre completo', 'warning');
    return;
  }
  authStore.updateProfile({ name: name, phone: phone });
}

function formatPaymentMethod(paymentMethod) {
  if (!paymentMethod) return paymentMethod;
  return String(paymentMethod).replace(/^Credit Card/, 'Tarjeta de crédito');
}

function formatMoney(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric.toFixed(2) : '0.00';
}

function openAddressForm() {
  addressForm.title = '';
  addressForm.street = '';
  addressForm.city = '';
  addressForm.state = '';
  addressForm.zip = '';
  addressForm.isDefault = false;
  addressFormValidated.value = false;
  showAddressForm.value = true;
}

function cancelAddressForm() {
  showAddressForm.value = false;
  addressFormValidated.value = false;
}

function submitAddress() {
  const title = addressForm.title.trim();
  const street = addressForm.street.trim();
  const city = addressForm.city.trim();
  const state = addressForm.state.trim();
  const zip = addressForm.zip.trim();
  addressFormValidated.value = true;

  if (!title || !street || !city || !state || !zip) {
    window.UiManager.showToast('Completa todos los campos de la dirección', 'warning');
    return;
  }

  authStore.saveAddress({
    title: title,
    street: street,
    city: city,
    state: state,
    zip: zip,
    country: 'Estados Unidos',
    isDefault: addressForm.isDefault
  });
  showAddressForm.value = false;
  addressFormValidated.value = false;
}

function deleteAddress(addressId) {
  authStore.deleteAddress(addressId);
}

watch(
  () => authStore.user,
  (currentUser) => {
    if (currentUser) syncProfile();
  },
  { immediate: true, deep: true }
);

watch(
  () => route.query.tab,
  (tab) => {
    activeTab.value = VALID_TABS.includes(tab) ? tab : 'profile';
  }
);

onMounted(() => {
  if (!authStore.user) {
    router.replace('/auth.html');
    return;
  }
  checkoutStore.refresh();
  syncProfile();
  ready.value = true;
});
</script>

<template>
  <!-- BREADCRUMBS START -->
  <div class="container mt-4 mb-3">
    <nav aria-label="Ruta de navegación">
      <ol class="breadcrumb">
        <li class="breadcrumb-item"><router-link to="/">Inicio</router-link></li>
        <li class="breadcrumb-item active" aria-current="page">Panel</li>
      </ol>
    </nav>
  </div>
  <!-- BREADCRUMBS END -->

  <main class="container mb-5">
    <div v-if="!ready || !user" class="text-center py-5">
      <span class="spinner-border text-primary" role="status" aria-hidden="true"></span>
    </div>

    <!-- DASHBOARD MAIN GRID START -->
    <div v-else class="row g-4">
      <!-- Left sidebar navigation tabs -->
      <aside class="col-lg-3">
        <div class="card border-0 shadow-sm bg-white p-3 rounded-3">
          <div class="text-center py-3 border-bottom mb-3">
            <img src="https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80" alt="Avatar" class="rounded-circle border p-1" width="80" height="80">
            <h2 class="h5 mt-3 mb-0 fw-bold js-user-display-name">{{ user.name }}</h2>
            <span class="small text-muted js-user-display-email">{{ user.email }}</span>
          </div>

          <nav id="dashboardTabs" class="nav flex-column gap-1 dashboard-nav" role="tablist">
            <button id="profile-tab" type="button" class="nav-link" :class="{ active: activeTab === 'profile' }" role="tab" aria-controls="profile-pane" :aria-selected="activeTab === 'profile' ? 'true' : 'false'" @click="selectTab('profile')">
              <i class="fa-solid fa-circle-user fa-lg"></i> Datos del perfil
            </button>
            <button id="orders-tab" type="button" class="nav-link" :class="{ active: activeTab === 'orders' }" role="tab" aria-controls="orders-pane" :aria-selected="activeTab === 'orders' ? 'true' : 'false'" @click="selectTab('orders')">
              <i class="fa-solid fa-box fa-lg"></i> Historial de pedidos
            </button>
            <button id="addresses-tab" type="button" class="nav-link" :class="{ active: activeTab === 'addresses' }" role="tab" aria-controls="addresses-pane" :aria-selected="activeTab === 'addresses' ? 'true' : 'false'" @click="selectTab('addresses')">
              <i class="fa-solid fa-map-location-dot fa-lg"></i> Direcciones guardadas
            </button>
            <button id="wishlist-tab" type="button" class="nav-link" :class="{ active: activeTab === 'wishlist' }" role="tab" aria-controls="wishlist-pane" :aria-selected="activeTab === 'wishlist' ? 'true' : 'false'" @click="selectTab('wishlist')">
              <i class="fa-solid fa-heart fa-lg"></i> Mi lista de deseos
            </button>
          </nav>
        </div>
      </aside>

      <!-- Right Tab contents -->
      <section class="col-lg-9">
        <div class="card border-0 shadow-sm bg-white p-4 rounded-3 h-100">
          <div id="dashboardContent" class="tab-content">
            <!-- PANE 1: PROFILE DETAILS -->
            <div v-show="activeTab === 'profile'" id="profile-pane" class="tab-pane" :class="{ show: activeTab === 'profile', active: activeTab === 'profile' }" role="tabpanel" aria-labelledby="profile-tab">
              <h2 class="h4 mb-4 border-bottom pb-2">Información del perfil</h2>

              <form id="form-profile" class="max-width-600" @submit.prevent="submitProfile">
                <div class="mb-3 row">
                  <label for="profName" class="col-sm-3 col-form-label small fw-semibold">Nombre completo</label>
                  <div class="col-sm-9">
                    <input id="profName" v-model="profileName" type="text" class="form-control" required>
                  </div>
                </div>

                <div class="mb-3 row">
                  <label for="profEmail" class="col-sm-3 col-form-label small fw-semibold">Correo electrónico</label>
                  <div class="col-sm-9">
                    <input id="profEmail" :value="user.email" type="email" class="form-control-plaintext text-muted fw-bold" readonly>
                  </div>
                </div>

                <div class="mb-4 row">
                  <label for="profPhone" class="col-sm-3 col-form-label small fw-semibold">Número de teléfono</label>
                  <div class="col-sm-9">
                    <input id="profPhone" v-model="profilePhone" type="tel" class="form-control" placeholder="Ingresa un número de contacto">
                  </div>
                </div>

                <div class="row">
                  <div class="col-sm-9 offset-sm-3">
                    <button type="submit" class="btn btn-primary px-4 py-2">Guardar cambios del perfil</button>
                  </div>
                </div>
              </form>
            </div>

            <!-- PANE 2: ORDER HISTORY -->
            <div v-show="activeTab === 'orders'" id="orders-pane" class="tab-pane" :class="{ show: activeTab === 'orders', active: activeTab === 'orders' }" role="tabpanel" aria-labelledby="orders-tab">
              <h2 class="h4 mb-4 border-bottom pb-2">Tus pedidos</h2>
              <div id="orders-list-container">
                <EmptyState
                  v-if="orders.length === 0"
                  message="Aún no has realizado ningún pedido. Cuando completes una compra, el registro de tus recibos aparecerá aquí."
                  icon-class="fa-box-open"
                />

                <div v-for="order in orders" :key="order.orderNumber" class="card p-3 border border-slate-200 rounded-3 mb-3 bg-light-subtle">
                  <div class="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center border-bottom pb-2 mb-3 gap-2">
                    <div>
                      <span class="text-muted small d-block">Código de pedido</span>
                      <strong class="text-primary">{{ order.orderNumber }}</strong>
                    </div>
                    <div>
                      <span class="text-muted small d-block">Fecha de compra</span>
                      <strong class="text-dark">{{ order.date }}</strong>
                    </div>
                    <div>
                      <span class="text-muted small d-block">Estado</span>
                      <span class="badge bg-primary-light text-primary">{{ STATUS_LABELS[order.status] || order.status }}</span>
                    </div>
                    <div class="text-sm-end">
                      <span class="text-muted small d-block">Costo total</span>
                      <strong class="text-dark fs-6">${{ formatMoney(order.totals && order.totals.total) }}</strong>
                    </div>
                  </div>

                  <div class="row g-3">
                    <div class="col-md-7 border-end-md">
                      <h3 class="h6 fw-bold text-muted text-uppercase mb-3">Artículos</h3>
                      <div v-for="(item, idx) in order.items || []" :key="item.id + '-' + idx + '-' + JSON.stringify(item.selectedSpecs || {})" class="d-flex justify-content-between align-items-center mb-2 border-bottom pb-2">
                        <div class="small">
                          <strong>{{ item.title }}</strong>
                          <span class="d-block text-muted" style="font-size: 0.75rem;">Cant.: {{ item.quantity }} | Marca: {{ item.brand }}</span>
                        </div>
                        <span class="fw-bold small text-dark">${{ item.price * item.quantity }}</span>
                      </div>
                    </div>
                    <div class="col-md-5">
                      <h3 class="h6 fw-bold text-muted text-uppercase mb-2">Detalles de entrega</h3>
                      <div class="small text-muted mb-3">
                        <strong>Dirección:</strong><br>
                        <template v-if="order.shippingAddress">
                          {{ order.shippingAddress.street }}<br>
                          {{ order.shippingAddress.city }}, {{ order.shippingAddress.state }} {{ order.shippingAddress.zip }}
                        </template>
                      </div>
                      <div class="small text-muted">
                        <strong>Velocidad:</strong> {{ SHIPPING_LABELS[order.shippingMethod] || order.shippingMethod }}<br>
                        <strong>Pago:</strong> {{ formatPaymentMethod(order.paymentMethod) }}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- PANE 3: SAVED ADDRESSES -->
            <div v-show="activeTab === 'addresses'" id="addresses-pane" class="tab-pane" :class="{ show: activeTab === 'addresses', active: activeTab === 'addresses' }" role="tabpanel" aria-labelledby="addresses-tab">
              <div class="d-flex justify-content-between align-items-center mb-4 border-bottom pb-2">
                <h2 class="h4 mb-0">Direcciones de envío</h2>
                <button type="button" class="btn btn-sm btn-primary py-2 px-3 js-toggle-address-form" @click="openAddressForm">
                  <i class="fa-solid fa-plus me-1"></i> Agregar nueva dirección
                </button>
              </div>

              <!-- Address Form Toggle -->
              <div v-show="showAddressForm" id="new-address-form-block" class="card p-3 border rounded-3 mb-4 bg-light">
                <h3 id="address-form-title" class="h6 fw-bold mb-3">Crear dirección de envío</h3>
                <form id="form-dashboard-address" novalidate :class="{ 'was-validated': addressFormValidated }" @submit.prevent="submitAddress">
                  <div class="row g-3">
                    <div class="col-12">
                      <label for="addrTitle" class="form-label small fw-semibold">Etiqueta de la dirección (p. ej., Casa, Trabajo)</label>
                      <input id="addrTitle" v-model="addressForm.title" type="text" class="form-control form-control-sm" placeholder="Casa" required>
                      <div class="invalid-feedback">Ingresa una etiqueta para la dirección.</div>
                    </div>
                    <div class="col-12">
                      <label for="addrStreet" class="form-label small fw-semibold">Dirección</label>
                      <input id="addrStreet" v-model="addressForm.street" type="text" class="form-control form-control-sm" required>
                      <div class="invalid-feedback">Ingresa la dirección.</div>
                    </div>
                    <div class="col-md-4">
                      <label for="addrCity" class="form-label small fw-semibold">Ciudad</label>
                      <input id="addrCity" v-model="addressForm.city" type="text" class="form-control form-control-sm" required>
                      <div class="invalid-feedback">Ingresa una ciudad.</div>
                    </div>
                    <div class="col-md-4">
                      <label for="addrState" class="form-label small fw-semibold">Estado / Región</label>
                      <input id="addrState" v-model="addressForm.state" type="text" class="form-control form-control-sm" required>
                      <div class="invalid-feedback">Ingresa un estado.</div>
                    </div>
                    <div class="col-md-4">
                      <label for="addrZip" class="form-label small fw-semibold">Código postal</label>
                      <input id="addrZip" v-model="addressForm.zip" type="text" class="form-control form-control-sm" required>
                      <div class="invalid-feedback">Ingresa un código postal.</div>
                    </div>
                  </div>
                  <div class="form-check mt-3">
                    <input id="addrDefaultCheckbox" v-model="addressForm.isDefault" class="form-check-input" type="checkbox">
                    <label class="form-check-label small text-muted" for="addrDefaultCheckbox">Marcar como mi dirección de envío predeterminada</label>
                  </div>
                  <div class="d-flex gap-2 mt-3 justify-content-end">
                    <button type="button" class="btn btn-sm btn-outline-secondary js-cancel-address-btn" @click="cancelAddressForm">Cancelar</button>
                    <button type="submit" class="btn btn-sm btn-primary">Guardar dirección</button>
                  </div>
                </form>
              </div>

              <!-- Address Grid list -->
              <div id="dashboard-addresses-grid" class="row g-3">
                <div v-if="addresses.length === 0" class="col-12">
                  <div class="alert alert-light border border-slate-200 text-center py-4 mb-0">
                    <i class="fa-solid fa-map-pin text-muted mb-2 fa-lg"></i>
                    <p class="mb-0 text-muted small">No se encontraron direcciones guardadas. Agrega una dirección de envío para agilizar el pago.</p>
                  </div>
                </div>
                <div v-for="addr in addresses" :key="addr.id" class="col-md-6">
                  <div class="card p-3 border rounded-3 h-100 position-relative bg-white shadow-sm">
                    <span v-if="addr.isDefault" class="badge bg-primary-light text-primary position-absolute" style="top:12px; right:12px;">Predeterminada</span>
                    <h3 class="h6 fw-bold text-dark mb-2">{{ addr.title }}</h3>
                    <div class="small text-muted mb-3">
                      <span class="d-block">{{ addr.street }}</span>
                      <span class="d-block">{{ addr.city }}, {{ addr.state }} {{ addr.zip }}</span>
                      <span class="d-block">{{ COUNTRY_LABELS[addr.country] || addr.country }}</span>
                    </div>
                    <div class="mt-auto d-flex gap-2">
                      <button type="button" class="btn btn-sm btn-link text-danger border-0 p-0 text-decoration-none js-delete-addr-btn" :data-id="addr.id" @click="deleteAddress(addr.id)">
                        <i class="fa-solid fa-trash-can me-1"></i> Eliminar
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- PANE 4: MY WISHLIST -->
            <div v-show="activeTab === 'wishlist'" id="wishlist-pane" class="tab-pane" :class="{ show: activeTab === 'wishlist', active: activeTab === 'wishlist' }" role="tabpanel" aria-labelledby="wishlist-tab">
              <h2 class="h4 mb-4 border-bottom pb-2">Tu lista de deseos</h2>
              <div id="wishlist-grid-container" class="row g-4">
                <div v-if="wishlistProducts.length === 0" class="col-12">
                  <EmptyState
                    message="Tu lista de deseos está vacía. ¡Empieza a agregar artículos mientras exploras nuestra colección de tecnología!"
                    icon-class="fa-heart-broken"
                  />
                </div>
                <template v-else>
                  <ProductCard
                    v-for="product in wishlistProducts"
                    :key="product.id"
                    :product="product"
                    col-class="col-6 col-md-4 col-lg-3 mb-4 js-wishlist-item"
                    :show-rating="false"
                    :show-badge="false"
                  />
                </template>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
    <!-- DASHBOARD MAIN GRID END -->
  </main>
</template>
