<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import ProductCard from '../components/ProductCard.vue';
import RatingStars from '../components/RatingStars.vue';
import { useCatalogStore } from '../stores/catalog.js';
import { useCartStore } from '../stores/cart.js';
import { useWishlistStore } from '../stores/wishlist.js';

const AUXILIARY_IMAGES = [
  'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=300&auto=format&fit=crop&q=60',
  'https://images.unsplash.com/photo-1504274066654-fa291bb523d2?w=300&auto=format&fit=crop&q=60'
];
const COLOR_OPTIONS = ['Edición estándar', 'Gris espacial', 'Negro mate'];

const route = useRoute();
const catalogStore = useCatalogStore();
const cartStore = useCartStore();
const wishlistStore = useWishlistStore();

const mainImage = ref('');
const activeThumb = ref(0);
const selectedQuantity = ref(1);
const selectedColor = ref('Edición estándar');
const reviewName = ref('');
const reviewRating = ref('5');
const reviewComment = ref('');

const product = computed(() => catalogStore.productById(route.query.id));
const inWishlist = computed(() => (product.value ? wishlistStore.has(product.value.id) : false));
const thumbs = computed(() => (product.value ? [product.value.image, ...AUXILIARY_IMAGES] : []));
const relatedProducts = computed(() => {
  // Referenciar el catálogo reactivo mantiene la lista sincronizada.
  void catalogStore.products;
  return product.value ? catalogStore.getRelatedProducts(product.value.id, 4) : [];
});

watch(
  () => (product.value ? product.value.id : null),
  () => {
    if (product.value) {
      mainImage.value = product.value.image;
      activeThumb.value = 0;
      selectedQuantity.value = 1;
      selectedColor.value = 'Edición estándar';
      reviewName.value = '';
      reviewRating.value = '5';
      reviewComment.value = '';
    } else {
      mainImage.value = '';
    }
  },
  { immediate: true }
);

function selectThumb(index) {
  activeThumb.value = index;
  mainImage.value = thumbs.value[index];
}

function decreaseQuantity() {
  if (selectedQuantity.value > 1) selectedQuantity.value -= 1;
}

function increaseQuantity() {
  if (!product.value) return;
  if (selectedQuantity.value < product.value.stock) {
    selectedQuantity.value += 1;
  } else {
    window.UiManager.showToast('No se pueden agregar más. Se alcanzó el límite de existencias disponibles.', 'warning');
  }
}

function addToCart() {
  if (!product.value) return;
  const result = cartStore.addItem(product.value.id, selectedQuantity.value, { Color: selectedColor.value });
  if (result.success) {
    selectedQuantity.value = 1;
  } else if (result.message) {
    window.UiManager.showToast(result.message, 'danger');
  }
}

function toggleWishlist() {
  if (!product.value) return;
  wishlistStore.toggleItem(product.value.id);
}

function submitReview() {
  if (!product.value) return;
  const author = reviewName.value.trim();
  const comment = reviewComment.value.trim();
  if (!author || !comment) return;

  const success = catalogStore.addReview(product.value.id, {
    author: author,
    rating: reviewRating.value,
    comment: comment
  });
  if (success) {
    window.UiManager.showToast('¡Reseña enviada correctamente!', 'success');
    reviewName.value = '';
    reviewComment.value = '';
    reviewRating.value = '5';
  }
}
</script>

<template>
  <!-- BREADCRUMBS START -->
  <div class="container mt-4 mb-3">
    <nav aria-label="Ruta de navegación">
      <ol class="breadcrumb">
        <li class="breadcrumb-item"><router-link to="/">Inicio</router-link></li>
        <li class="breadcrumb-item"><router-link to="/catalog.html">Catálogo</router-link></li>
        <li class="breadcrumb-item active js-breadcrumb-active" aria-current="page">{{ product ? product.title : 'Detalle del producto' }}</li>
      </ol>
    </nav>
  </div>
  <!-- BREADCRUMBS END -->

  <!-- PRODUCT CONTAINER START -->
  <main class="container mb-5">
    <!-- Error/Not Found Block -->
    <div v-if="!product" id="product-error-block" class="py-5 text-center">
      <i class="fa-solid fa-triangle-exclamation fa-4x text-danger mb-3"></i>
      <h2>Producto no encontrado</h2>
      <p class="text-muted">El producto que solicitaste no existe o ha sido descontinuado.</p>
      <router-link to="/catalog.html" class="btn btn-primary mt-3">Volver al catálogo</router-link>
    </div>

    <template v-else>
      <!-- Product Layout Grid -->
      <div id="product-detail-grid" class="row g-4 g-lg-5">
        <!-- Left Column: Gallery -->
        <section class="col-lg-6">
          <div class="gallery-main-img">
            <img id="main-product-image" :src="mainImage" :alt="product.title">
          </div>
          <div id="product-thumb-container" class="gallery-thumbnails">
            <button
              v-for="(src, idx) in thumbs"
              :key="'thumb-' + idx"
              type="button"
              class="thumb-img"
              :class="{ active: activeThumb === idx }"
              :aria-label="'Ver ángulo de imagen ' + (idx + 1)"
              @click="selectThumb(idx)"
            >
              <img :src="src" :alt="'Ángulo de miniatura ' + (idx + 1)">
            </button>
          </div>
        </section>

        <!-- Right Column: Info Details -->
        <section class="col-lg-6">
          <span class="badge bg-primary-light text-primary mb-2 js-detail-category" style="font-size: 0.8rem; font-weight:600; padding: 0.35rem 0.75rem;">{{ catalogStore.categoryLabel(product.category) }}</span>
          <h1 id="product-title-header" class="h2 mb-2 js-detail-title">{{ product.title }}</h1>

          <div class="d-flex align-items-center gap-3 mb-4 flex-wrap">
            <div class="rating-stars mb-0 js-detail-stars">
              <RatingStars :rating="product.rating" />
            </div>
            <span class="text-muted small js-detail-review-count">({{ product.reviews.length }} reseñas)</span>
            <span class="text-muted">|</span>
            <span class="small js-detail-brand">Marca: <strong>{{ product.brand }}</strong></span>
          </div>

          <div class="card p-4 border-0 shadow-sm bg-white rounded-3 mb-4">
            <div class="d-flex align-items-center gap-3 mb-3 flex-wrap">
              <span class="fs-2 fw-bold text-dark js-detail-price">${{ product.price }}</span>
              <span v-show="product.oldPrice" class="text-muted text-decoration-line-through fs-5 js-detail-oldprice">${{ product.oldPrice }}</span>
              <span
                class="badge js-detail-stock-status"
                :class="product.stock > 0 ? 'bg-success-subtle text-success border border-success-subtle' : 'bg-danger-subtle text-danger border border-danger-subtle'"
              >
                {{ product.stock > 0 ? `En stock (${product.stock} disponibles)` : 'Sin stock' }}
              </span>
            </div>
            <p class="text-muted small mb-0 js-detail-desc">{{ product.description }}</p>
          </div>

          <!-- Specifications Table -->
          <h2 class="h5 mb-3">Especificaciones</h2>
          <div class="table-responsive mb-4">
            <table class="table table-sm table-striped border-top">
              <tbody id="specs-table-body">
                <tr v-for="(value, key) in product.specs" :key="key">
                  <td class="fw-semibold text-muted py-2" style="width: 35%;">{{ key }}</td>
                  <td class="text-dark py-2">{{ value }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Color Options -->
          <div class="mb-4">
            <label class="form-label small fw-bold text-muted text-uppercase mb-2">Seleccionar color</label>
            <div id="color-selectors" class="d-flex gap-2 flex-wrap">
              <button
                v-for="color in COLOR_OPTIONS"
                :key="color"
                type="button"
                class="btn btn-sm btn-outline-dark js-color-btn"
                :class="{ active: selectedColor === color }"
                :data-color="color"
                @click="selectedColor = color"
              >
                {{ color }}
              </button>
            </div>
          </div>

          <!-- Add Actions Panel -->
          <div class="d-flex align-items-center gap-3 mt-4 pt-3 border-top">
            <div class="d-flex align-items-center border rounded-3 bg-white" style="height: 48px; width: 130px; justify-content: space-between; padding: 0 10px;">
              <button class="btn btn-link text-dark p-0 border-0 js-qty-minus" type="button" aria-label="Disminuir cantidad" @click="decreaseQuantity"><i class="fa-solid fa-minus"></i></button>
              <span id="qty-value" class="fw-bold js-qty-value">{{ selectedQuantity }}</span>
              <button class="btn btn-link text-dark p-0 border-0 js-qty-plus" type="button" aria-label="Aumentar cantidad" @click="increaseQuantity"><i class="fa-solid fa-plus"></i></button>
            </div>

            <button
              id="add-to-cart-detail"
              type="button"
              class="btn btn-primary h-100 flex-grow-1 py-3 js-add-cart-detail"
              :disabled="product.stock <= 0"
              @click="addToCart"
            >
              <i class="fa-solid fa-cart-plus me-2"></i> Agregar al carrito
            </button>

            <button
              type="button"
              class="btn btn-outline-secondary d-flex align-items-center justify-content-center js-wishlist-toggle-detail"
              :class="{ 'border-danger': inWishlist }"
              style="height: 48px; width: 48px; border-radius: var(--radius-md);"
              :aria-label="inWishlist ? 'Quitar de la lista de deseos' : 'Agregar a la lista de deseos'"
              @click="toggleWishlist"
            >
              <i class="fa-lg" :class="inWishlist ? 'fa-solid fa-heart text-danger' : 'fa-regular fa-heart'"></i>
            </button>
          </div>
        </section>
      </div>

      <!-- REVIEWS SECTION START -->
      <section id="product-reviews-block" class="mt-5 pt-5 border-top">
        <div class="row g-4 g-lg-5">
          <!-- Left: Summary Metrics -->
          <div class="col-md-4">
            <h2 class="h4 mb-3">Reseñas de clientes</h2>
            <div class="card p-4 border-0 shadow-sm bg-white rounded-3 text-center mb-4">
              <div class="display-3 fw-bold text-dark js-review-avg">{{ product.rating }}</div>
              <div class="rating-stars justify-content-center fs-5 my-2 js-review-avg-stars">
                <RatingStars :rating="product.rating" />
              </div>
              <span class="text-muted small js-review-total-count">Basado en {{ product.reviews.length }} reseñas</span>
            </div>

            <!-- Add Review Form -->
            <div class="card p-4 border-0 shadow-sm bg-white rounded-3">
              <h3 class="h5 mb-3">Escribe una reseña</h3>
              <form class="js-review-form" @submit.prevent="submitReview">
                <div class="mb-3">
                  <label for="reviewName" class="form-label small fw-semibold">Tu nombre</label>
                  <input id="reviewName" v-model="reviewName" type="text" class="form-control form-control-sm" placeholder="p. ej., Ana Pérez" required>
                </div>
                <div class="mb-3">
                  <label for="reviewRating" class="form-label small fw-semibold d-block">Calificación</label>
                  <select id="reviewRating" v-model="reviewRating" class="form-select form-select-sm" required>
                    <option value="5">5 estrellas - Excelente</option>
                    <option value="4">4 estrellas - Muy bueno</option>
                    <option value="3">3 estrellas - Regular</option>
                    <option value="2">2 estrellas - Insatisfecho</option>
                    <option value="1">1 estrella - Malo</option>
                  </select>
                </div>
                <div class="mb-3">
                  <label for="reviewComment" class="form-label small fw-semibold">Comentario de la reseña</label>
                  <textarea id="reviewComment" v-model="reviewComment" class="form-control form-control-sm" rows="3" placeholder="Comparte tu experiencia..." required></textarea>
                </div>
                <button type="submit" class="btn btn-primary btn-sm w-100 py-2">Enviar reseña</button>
              </form>
            </div>
          </div>

          <!-- Right: Reviews List -->
          <div class="col-md-8">
            <h2 class="h4 mb-4">Reseñas publicadas</h2>
            <div id="reviews-feed-container">
              <div v-if="product.reviews.length === 0" class="alert alert-light border border-slate-200 text-center py-4">
                <i class="fa-solid fa-comment-dots text-muted mb-2 fa-lg"></i>
                <p class="mb-0 text-muted small">Aún no hay reseñas para este producto. ¡Sé el primero en compartir tu opinión!</p>
              </div>
              <template v-else>
                <article v-for="(review, idx) in product.reviews" :key="idx + '-' + review.author + '-' + review.date" class="review-card">
                  <div class="d-flex justify-content-between align-items-center mb-2">
                    <h4 class="h6 mb-0 fw-bold text-dark">{{ review.author }}</h4>
                    <span class="text-muted small">{{ review.date }}</span>
                  </div>
                  <div class="rating-stars fs-6 mb-2">
                    <RatingStars :rating="review.rating" />
                  </div>
                  <p class="mb-0 small text-slate-700">{{ review.comment }}</p>
                </article>
              </template>
            </div>
          </div>
        </div>
      </section>
      <!-- REVIEWS SECTION END -->

      <!-- RELATED PRODUCTS SECTION START -->
      <section v-if="relatedProducts.length > 0" id="related-products-block" class="mt-5 pt-5 border-top">
        <h2 class="mb-4">Productos relacionados</h2>
        <div id="related-products-container" class="row g-4">
          <ProductCard
            v-for="related in relatedProducts"
            :key="related.id"
            :product="related"
            col-class="col-6 col-md-3"
          />
        </div>
      </section>
      <!-- RELATED PRODUCTS SECTION END -->
    </template>
  </main>
  <!-- PRODUCT CONTAINER END -->
</template>
