<script setup>
import { computed } from 'vue';
import RatingStars from './RatingStars.vue';
import { useCatalogStore } from '../stores/catalog.js';
import { useCartStore } from '../stores/cart.js';
import { useWishlistStore } from '../stores/wishlist.js';

const props = defineProps({
  product: {
    type: Object,
    required: true
  },
  colClass: {
    type: String,
    default: 'col-6 col-md-4 col-lg-3 mb-4'
  },
  showRating: {
    type: Boolean,
    default: true
  },
  showBadge: {
    type: Boolean,
    default: true
  }
});

const catalogStore = useCatalogStore();
const cartStore = useCartStore();
const wishlistStore = useWishlistStore();

const inWishlist = computed(() => wishlistStore.has(props.product.id));
const productRoute = computed(() => ({ path: '/product.html', query: { id: props.product.id } }));
const categoryLabel = computed(() => catalogStore.categoryLabel(props.product.category));
const reviewCount = computed(() => (Array.isArray(props.product.reviews) ? props.product.reviews.length : 0));

function addToCart() {
  const result = cartStore.addItem(props.product.id, 1);
  if (!result.success && result.message) {
    window.UiManager.showToast(result.message, 'danger');
  }
}

function toggleWishlist() {
  wishlistStore.toggleItem(props.product.id);
}
</script>

<template>
  <div :class="colClass">
    <article class="product-card">
      <div class="product-img-wrapper">
        <span v-if="showBadge && product.oldPrice" class="product-badge sale">Oferta</span>
        <span v-else-if="showBadge" class="product-badge">Nuevo</span>
        <button
          class="wishlist-btn js-toggle-wishlist"
          :class="{ active: inWishlist }"
          :data-id="product.id"
          :aria-label="inWishlist ? 'Quitar de la lista de deseos' : 'Agregar a la lista de deseos'"
          type="button"
          @click="toggleWishlist"
        >
          <i :class="inWishlist ? 'fa-solid fa-heart' : 'fa-regular fa-heart'"></i>
        </button>
        <router-link :to="productRoute">
          <img :src="product.image" :alt="product.title" loading="lazy">
        </router-link>
      </div>
      <div class="product-info">
        <span class="product-category">{{ categoryLabel }}</span>
        <router-link :to="productRoute">
          <h3 class="product-title">{{ product.title }}</h3>
        </router-link>
        <div v-if="showRating" class="rating-stars">
          <RatingStars :rating="product.rating" />
          <span class="rating-count">({{ reviewCount }})</span>
        </div>
        <div class="product-footer">
          <span class="product-price">
            ${{ product.price }}
            <span v-if="product.oldPrice" class="old-price">${{ product.oldPrice }}</span>
          </span>
          <button class="add-cart-icon-btn js-add-to-cart" :data-id="product.id" aria-label="Agregar al carrito" type="button" @click="addToCart">
            <i class="fa-solid fa-cart-plus"></i>
          </button>
        </div>
      </div>
    </article>
  </div>
</template>
