<script setup>
import AppNavbar from './components/AppNavbar.vue';
import AppFooter from './components/AppFooter.vue';
import GamingAiChat from './components/GamingAiChat.vue';
import { useAuthStore } from './stores/auth.js';
import { useCartStore } from './stores/cart.js';
import { useCatalogStore } from './stores/catalog.js';
import { useCheckoutStore } from './stores/checkout.js';
import { useWishlistStore } from './stores/wishlist.js';

const authStore = useAuthStore();
const cartStore = useCartStore();
const wishlistStore = useWishlistStore();
const checkoutStore = useCheckoutStore();
useCatalogStore();

// Se inicializan de forma síncrona antes de montar las vistas hijas para que
// las guardas de checkout/dashboard dispongan del estado real inmediatamente.
authStore.init();
cartStore.init();
wishlistStore.init();
checkoutStore.refresh();
</script>

<template>
  <div class="cf-app-shell">
    <AppNavbar />
    <div class="cf-app-content">
      <router-view />
    </div>
    <AppFooter />
    <GamingAiChat />
  </div>
</template>
