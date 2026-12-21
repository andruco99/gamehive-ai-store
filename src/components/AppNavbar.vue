<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth.js';
import { useCartStore } from '../stores/cart.js';
import { useWishlistStore } from '../stores/wishlist.js';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const cartStore = useCartStore();
const wishlistStore = useWishlistStore();

const searchQuery = ref('');
const mobileOpen = ref(false);
const userMenuOpen = ref(false);

const isCatalog = computed(() => route.name === 'catalog');
const firstName = computed(() => (authStore.user && authStore.user.name ? authStore.user.name.split(' ')[0] : ''));

watch(
  () => route.query.search,
  (value) => {
    if (route.name === 'catalog') searchQuery.value = typeof value === 'string' ? value : '';
  },
  { immediate: true }
);

function closeMobile() {
  mobileOpen.value = false;
  userMenuOpen.value = false;
}

function submitSearch() {
  const query = searchQuery.value.trim();
  if (query) {
    router.push({ path: '/catalog.html', query: { search: query } });
  } else {
    router.push({ path: '/catalog.html' });
  }
  closeMobile();
}

function toggleUserMenu() {
  userMenuOpen.value = !userMenuOpen.value;
}

function logout() {
  authStore.logout();
  closeMobile();
  router.push('/');
}

function onDocumentClick(event) {
  if (!event.target.closest || !event.target.closest('.user-nav-dropdown')) {
    userMenuOpen.value = false;
  }
}

onMounted(() => document.addEventListener('click', onDocumentClick));
onBeforeUnmount(() => document.removeEventListener('click', onDocumentClick));
</script>

<template>
  <nav class="navbar navbar-expand-lg navbar-light fixed-top cf-navbar">
    <div class="container">
      <router-link class="navbar-brand" to="/" @click="closeMobile">
        <img src="/image/logo.png" width="34" height="34" alt="Logotipo de CommerceFlow">
        <span>CommerceFlow</span>
      </router-link>

      <button
        class="navbar-toggler border-0"
        type="button"
        aria-controls="navbarContent"
        :aria-expanded="mobileOpen ? 'true' : 'false'"
        aria-label="Alternar navegación"
        @click="mobileOpen = !mobileOpen"
      >
        <i class="fa-solid fa-bars-staggered text-dark"></i>
      </button>

      <div class="collapse navbar-collapse" :class="{ show: mobileOpen }" id="navbarContent">
        <form class="d-flex mx-auto search-container my-3 my-lg-0 js-search-form" @submit.prevent="submitSearch">
          <i class="fa-solid fa-magnifying-glass search-icon"></i>
          <input
            v-model="searchQuery"
            class="form-control search-input js-search-input w-100"
            type="search"
            placeholder="Buscar audífonos, relojes inteligentes, laptops..."
            aria-label="Buscar"
          >
        </form>

        <div class="d-flex align-items-center gap-3 justify-content-end">
          <router-link
            to="/catalog.html"
            class="nav-link fw-semibold px-2"
            :class="{ active: isCatalog, 'text-primary': isCatalog }"
            @click="closeMobile"
          >
            Catálogo
          </router-link>

          <router-link to="/dashboard.html?tab=wishlist" class="nav-action-btn" aria-label="Lista de deseos" @click="closeMobile">
            <i class="fa-regular fa-heart fa-lg"></i>
            <span v-show="wishlistStore.count > 0" class="badge-count js-wishlist-count">{{ wishlistStore.count }}</span>
          </router-link>

          <router-link to="/cart.html" class="nav-action-btn" aria-label="Carrito de compras" @click="closeMobile">
            <i class="fa-solid fa-bag-shopping fa-lg"></i>
            <span v-show="cartStore.count > 0" class="badge-count js-cart-count">{{ cartStore.count }}</span>
          </router-link>

          <div class="js-auth-nav-container">
            <div v-if="authStore.user" class="dropdown user-nav-dropdown" :class="{ show: userMenuOpen }">
              <button
                type="button"
                class="user-profile-badge dropdown-toggle border-0 bg-transparent"
                id="userDropdown"
                :aria-expanded="userMenuOpen ? 'true' : 'false'"
                aria-haspopup="true"
                @click.stop="toggleUserMenu"
              >
                <img src="https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80" alt="Avatar">
                <span class="d-none d-md-inline">{{ firstName }}</span>
              </button>
              <ul
                class="dropdown-menu dropdown-menu-end"
                :class="{ show: userMenuOpen }"
                :style="userMenuOpen ? 'display: block;' : ''"
                aria-labelledby="userDropdown"
              >
                <li><h6 class="dropdown-header">Hola, {{ authStore.user.name }}</h6></li>
                <li>
                  <router-link class="dropdown-item" to="/dashboard.html" @click="closeMobile">
                    <i class="fa-solid fa-gauge me-2 text-muted"></i> Panel
                  </router-link>
                </li>
                <li>
                  <router-link class="dropdown-item" to="/dashboard.html?tab=orders" @click="closeMobile">
                    <i class="fa-solid fa-box me-2 text-muted"></i> Mis pedidos
                  </router-link>
                </li>
                <li>
                  <router-link class="dropdown-item" to="/dashboard.html?tab=wishlist" @click="closeMobile">
                    <i class="fa-solid fa-heart me-2 text-muted"></i> Lista de deseos
                  </router-link>
                </li>
                <li><hr class="dropdown-divider"></li>
                <li>
                  <button class="dropdown-item text-danger js-logout-btn" type="button" @click="logout">
                    <i class="fa-solid fa-right-from-bracket me-2"></i> Cerrar sesión
                  </button>
                </li>
              </ul>
            </div>

            <router-link
              v-else
              to="/auth.html"
              class="btn btn-outline-primary py-2 px-3 border-0 d-flex align-items-center gap-2"
              @click="closeMobile"
            >
              <i class="fa-solid fa-circle-user fa-xl"></i>
              <div class="text-start lh-1">
                <span class="d-block text-muted" style="font-size: 0.7rem; font-weight: 400;">Hola, inicia sesión</span>
                <span class="d-block text-dark fw-bold" style="font-size: 0.85rem; font-family: var(--font-heading);">Tu cuenta</span>
              </div>
            </router-link>
          </div>
        </div>
      </div>
    </div>
  </nav>
</template>
