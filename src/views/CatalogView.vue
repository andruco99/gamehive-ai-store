<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ProductCard from '../components/ProductCard.vue';
import ProductGridSkeleton from '../components/ProductGridSkeleton.vue';
import EmptyState from '../components/EmptyState.vue';
import { useCatalogStore } from '../stores/catalog.js';

const route = useRoute();
const router = useRouter();
const catalogStore = useCatalogStore();

const ITEMS_PER_PAGE = 12;

const filters = reactive({
  search: '',
  category: 'All',
  brands: [],
  minRating: 0,
  minPrice: null,
  maxPrice: null,
  inStockOnly: false,
  sortBy: 'featured'
});

const currentPage = ref(1);
const loading = ref(true);
let loadingTimer = null;

const results = computed(() => {
  // Se referencia catalogStore.products para que la lista se actualice si cambia
  // el catálogo (por ejemplo, al añadir una reseña).
  const source = catalogStore.products;
  const byId = new Map(source.map((product) => [product.id, product]));
  const rawResults = window.ProductEngine.queryProducts({
    search: filters.search,
    category: filters.category,
    brands: [...filters.brands],
    minRating: filters.minRating,
    minPrice: filters.minPrice,
    maxPrice: filters.maxPrice,
    inStockOnly: filters.inStockOnly,
    sortBy: filters.sortBy
  });
  return rawResults.map((product) => byId.get(product.id)).filter(Boolean);
});

const totalPages = computed(() => Math.max(1, Math.ceil(results.value.length / ITEMS_PER_PAGE)));

const paginatedProducts = computed(() => {
  const page = Math.min(currentPage.value, totalPages.value);
  const start = (page - 1) * ITEMS_PER_PAGE;
  return results.value.slice(start, start + ITEMS_PER_PAGE);
});

watch(totalPages, (pages) => {
  if (currentPage.value > pages) currentPage.value = pages;
});

function applyRouteQuery() {
  const query = route.query;
  filters.search = typeof query.search === 'string' ? query.search : '';
  filters.category = typeof query.category === 'string' && query.category !== '' ? query.category : 'All';
  filters.brands = [];
  filters.minRating = 0;
  filters.minPrice = null;
  filters.maxPrice = null;
  filters.inStockOnly = false;
  filters.sortBy = 'featured';
  currentPage.value = 1;
}

function resetPageAndScroll() {
  currentPage.value = 1;
}

function onMinPriceInput(event) {
  const value = event.target.value;
  filters.minPrice = value !== '' ? Number(value) : null;
  resetPageAndScroll();
}

function onMaxPriceInput(event) {
  const value = event.target.value;
  filters.maxPrice = value !== '' ? Number(value) : null;
  resetPageAndScroll();
}

function resetFilters() {
  filters.search = '';
  filters.category = 'All';
  filters.brands = [];
  filters.minRating = 0;
  filters.minPrice = null;
  filters.maxPrice = null;
  filters.inStockOnly = false;
  filters.sortBy = 'featured';
  currentPage.value = 1;

  // Los inputs numéricos no usan v-model para replicar el comportamiento clásico;
  // se limpian explícitamente sus valores DOM.
  const minInput = document.querySelector('.js-min-price-input');
  const maxInput = document.querySelector('.js-max-price-input');
  if (minInput) minInput.value = '';
  if (maxInput) maxInput.value = '';

  if (route.query.search || route.query.category) {
    router.replace({ path: '/catalog.html' });
  }
}

function goToPage(page) {
  if (page < 1 || page > totalPages.value || page === currentPage.value) return;
  currentPage.value = page;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

watch(
  () => [route.query.search, route.query.category, route.name],
  () => {
    if (route.name === 'catalog') applyRouteQuery();
  }
);

onMounted(() => {
  applyRouteQuery();
  loadingTimer = window.setTimeout(() => {
    loading.value = false;
  }, 250);
});

onBeforeUnmount(() => {
  if (loadingTimer) window.clearTimeout(loadingTimer);
});
</script>

<template>
  <!-- BREADCRUMBS START -->
  <div class="container mt-4 mb-3">
    <nav aria-label="Ruta de navegación">
      <ol class="breadcrumb">
        <li class="breadcrumb-item"><router-link to="/">Inicio</router-link></li>
        <li class="breadcrumb-item active" aria-current="page">Catálogo</li>
      </ol>
    </nav>
  </div>
  <!-- BREADCRUMBS END -->

  <!-- CATALOG WRAPPER START -->
  <main class="container mb-5">
    <div class="row g-4">
      <!-- FILTER SIDEBAR START -->
      <aside class="col-lg-3">
        <div class="filter-sidebar">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <h2 class="h5 mb-0"><i class="fa-solid fa-sliders me-2 text-primary"></i> Filtros</h2>
            <button class="btn btn-sm btn-link text-decoration-none js-reset-filters p-0" type="button" @click="resetFilters">Limpiar todo</button>
          </div>

          <!-- Category Filter -->
          <div class="filter-section">
            <h3 class="filter-section-title">Categoría</h3>
            <div id="category-filter-list">
              <div class="form-check mb-2">
                <input
                  id="cat-all"
                  v-model="filters.category"
                  class="form-check-input js-cat-check"
                  type="radio"
                  name="catFilter"
                  value="All"
                  @change="resetPageAndScroll"
                >
                <label class="form-check-label small" for="cat-all">Todas las categorías</label>
              </div>
              <div v-for="(cat, idx) in catalogStore.categories" :key="cat" class="form-check mb-2">
                <input
                  :id="'cat-' + idx"
                  v-model="filters.category"
                  class="form-check-input js-cat-check"
                  type="radio"
                  name="catFilter"
                  :value="cat"
                  @change="resetPageAndScroll"
                >
                <label class="form-check-label small text-capitalize" :for="'cat-' + idx">{{ catalogStore.categoryLabel(cat) }}</label>
              </div>
            </div>
          </div>

          <!-- Brand Filter -->
          <div class="filter-section">
            <h3 class="filter-section-title">Marca</h3>
            <div id="brand-filter-list" style="max-height: 160px; overflow-y: auto;">
              <div v-for="(brand, idx) in catalogStore.brands" :key="brand" class="form-check mb-2">
                <input
                  :id="'brand-' + idx"
                  v-model="filters.brands"
                  class="form-check-input js-brand-check"
                  type="checkbox"
                  :value="brand"
                  @change="resetPageAndScroll"
                >
                <label class="form-check-label small" :for="'brand-' + idx">{{ brand }}</label>
              </div>
            </div>
          </div>

          <!-- Price Filter -->
          <div class="filter-section">
            <h3 class="filter-section-title">Rango de precio</h3>
            <div class="d-flex align-items-center gap-2 mb-3">
              <span class="text-muted small">$</span>
              <input type="number" class="form-control form-control-sm js-min-price-input" placeholder="Mín" min="0" @input="onMinPriceInput">
              <span class="text-muted small">-</span>
              <span class="text-muted small">$</span>
              <input type="number" class="form-control form-control-sm js-max-price-input" placeholder="Máx" min="0" @input="onMaxPriceInput">
            </div>
          </div>

          <!-- Rating Filter -->
          <div class="filter-section">
            <h3 class="filter-section-title">Calificación del cliente</h3>
            <div class="stars-filter">
              <div class="form-check mb-2">
                <input id="r4" v-model.number="filters.minRating" class="form-check-input js-rating-filter" type="radio" name="ratingFilter" :value="4.0" @change="resetPageAndScroll">
                <label class="form-check-label text-dark small" for="r4">
                  4.0 y más
                  <span class="text-warning"><i class="fa-solid fa-star"></i><i class="fa-solid fa-star"></i><i class="fa-solid fa-star"></i><i class="fa-solid fa-star"></i></span>
                </label>
              </div>
              <div class="form-check mb-2">
                <input id="r3" v-model.number="filters.minRating" class="form-check-input js-rating-filter" type="radio" name="ratingFilter" :value="3.0" @change="resetPageAndScroll">
                <label class="form-check-label text-dark small" for="r3">
                  3.0 y más
                  <span class="text-warning"><i class="fa-solid fa-star"></i><i class="fa-solid fa-star"></i><i class="fa-solid fa-star"></i></span>
                </label>
              </div>
              <div class="form-check mb-2">
                <input id="rall" v-model.number="filters.minRating" class="form-check-input js-rating-filter" type="radio" name="ratingFilter" :value="0.0" @change="resetPageAndScroll">
                <label class="form-check-label text-dark small" for="rall">Todas las calificaciones</label>
              </div>
            </div>
          </div>

          <!-- Availability Filter -->
          <div class="filter-section">
            <h3 class="filter-section-title">Disponibilidad</h3>
            <div class="form-check">
              <input id="stockOnly" v-model="filters.inStockOnly" class="form-check-input js-stock-filter" type="checkbox" @change="resetPageAndScroll">
              <label class="form-check-label small" for="stockOnly">Solo en stock</label>
            </div>
          </div>
        </div>
      </aside>
      <!-- FILTER SIDEBAR END -->

      <!-- CATALOG CONTENT START -->
      <section class="col-lg-9">
        <!-- Toolbar Header -->
        <div class="card p-3 mb-4 border-0 shadow-sm bg-white rounded-3">
          <div class="row align-items-center g-3">
            <div class="col-md-6">
              <div class="text-muted small">
                Mostrando <strong class="text-dark js-result-count">{{ results.length }}</strong> productos
                <span v-show="filters.search" class="js-search-status"> para "<strong class="text-primary js-query-text">{{ filters.search }}</strong>"</span>
              </div>
            </div>
            <div class="col-md-6 d-flex justify-content-md-end align-items-center gap-3">
              <label for="sortBy" class="small text-muted text-nowrap mb-0">Ordenar por:</label>
              <select id="sortBy" v-model="filters.sortBy" class="form-select form-select-sm js-sort-select" style="max-width: 180px;">
                <option value="featured">Destacados</option>
                <option value="price-asc">Precio: menor a mayor</option>
                <option value="price-desc">Precio: mayor a menor</option>
                <option value="rating">Mejor calificados</option>
              </select>
            </div>
          </div>
        </div>

        <!-- Products Grid Container -->
        <div id="catalog-products-container" class="row g-4">
          <template v-if="loading">
            <ProductGridSkeleton :count="8" col-class="col-6 col-md-4 mb-4" />
          </template>
          <template v-else-if="results.length === 0">
            <div class="col-12">
              <EmptyState
                message="Intenta ampliar tus términos de búsqueda o desmarcar los filtros de la barra lateral."
                icon-class="fa-store-slash"
              />
            </div>
          </template>
          <template v-else>
            <ProductCard
              v-for="product in paginatedProducts"
              :key="product.id"
              :product="product"
              col-class="col-6 col-md-4 mb-4"
            />
          </template>
        </div>

        <!-- Pagination Section -->
        <nav v-if="!loading && totalPages > 1" aria-label="Navegación de páginas" class="mt-5 d-flex justify-content-center">
          <ul id="catalog-pagination" class="pagination pagination-md shadow-sm rounded">
            <li class="page-item" :class="{ disabled: currentPage === 1 }">
              <button class="page-link js-page-btn" type="button" @click="goToPage(currentPage - 1)">Anterior</button>
            </li>
            <li v-for="page in totalPages" :key="page" class="page-item" :class="{ active: currentPage === page }">
              <button class="page-link js-page-btn" type="button" @click="goToPage(page)">{{ page }}</button>
            </li>
            <li class="page-item" :class="{ disabled: currentPage === totalPages }">
              <button class="page-link js-page-btn" type="button" @click="goToPage(currentPage + 1)">Siguiente</button>
            </li>
          </ul>
        </nav>
      </section>
      <!-- CATALOG CONTENT END -->
    </div>
  </main>
  <!-- CATALOG WRAPPER END -->
</template>
