<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import ProductCard from '../components/ProductCard.vue';
import ProductGridSkeleton from '../components/ProductGridSkeleton.vue';
import { useCatalogStore } from '../stores/catalog.js';

const catalogStore = useCatalogStore();

const slides = [
  {
    tag: 'Lanzamiento con cancelación de ruido',
    title: 'Precisión acústica',
    desc: 'Experimenta un aislamiento acústico de siguiente nivel con graves profundos y una comodidad inalámbrica duradera.',
    cta: 'Comprar audífonos',
    category: 'Audio',
    image: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=1600&auto=format&fit=crop&q=80',
    alt: 'Diapositiva de audífonos con ANC'
  },
  {
    tag: 'Lanzamiento exclusivo',
    title: 'Fortaleza de titanio',
    desc: 'Actualiza a ópticas de alto rendimiento y pantallas hiperdetalladas en la siguiente generación de dispositivos móviles.',
    cta: 'Explorar teléfonos',
    category: 'Mobile',
    image: 'https://images.unsplash.com/photo-1510557880182-3d4d3cba35a5?w=1600&auto=format&fit=crop&q=80',
    alt: 'Diapositiva de teléfonos inteligentes de titanio'
  },
  {
    tag: 'Fitness y aventura',
    title: 'Mantén el ritmo',
    desc: 'Métricas biométricas precisas, coaching de sueño y carcasas resistentes y sumergibles que registran tu aventura.',
    cta: 'Descubrir tecnología vestible',
    category: 'Wearables',
    image: 'https://images.unsplash.com/photo-1579586337278-3befd40fd17a?w=1600&auto=format&fit=crop&q=80',
    alt: 'Diapositiva de reloj inteligente premium'
  }
];

const categories = [
  {
    label: 'Portátiles',
    category: 'Laptops',
    image: 'https://images.unsplash.com/photo-1593642632823-8f785ba67e45?w=400&auto=format&fit=crop&q=80',
    alt: 'Categoría de laptops'
  },
  {
    label: 'Teléfonos',
    category: 'Mobile',
    image: 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=400&auto=format&fit=crop&q=80',
    alt: 'Categoría de teléfonos'
  },
  {
    label: 'Dispositivos de audio',
    category: 'Audio',
    image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&auto=format&fit=crop&q=80',
    alt: 'Categoría de audio'
  },
  {
    label: 'Tecnología vestible',
    category: 'Wearables',
    image: 'https://images.unsplash.com/photo-1542496658-e33a6d0d50f6?w=400&auto=format&fit=crop&q=80',
    alt: 'Categoría de tecnología vestible'
  }
];

const features = [
  { icon: 'fa-truck-fast', title: 'Envío gratis', desc: 'En todos los pedidos superiores a $150.00' },
  { icon: 'fa-rotate-left', title: 'Devoluciones en 30 días', desc: 'Política de devoluciones sin complicaciones' },
  { icon: 'fa-shield-halved', title: 'Pagos seguros', desc: 'Procesos de pago totalmente cifrados' },
  { icon: 'fa-headset', title: 'Soporte 24/7', desc: 'Contáctanos por chat en cualquier momento' }
];

const activeSlide = ref(0);
const activeFilter = ref('all');
const loading = ref(true);
const newsletterEmail = ref('');

let carouselTimer = null;
let productsTimer = null;

const featuredProducts = computed(() => {
  let items = catalogStore.products;
  if (activeFilter.value !== 'all') {
    items = items.filter((product) => product.category === activeFilter.value);
  }
  return items.slice(0, 8);
});

function goToSlide(index) {
  activeSlide.value = (index + slides.length) % slides.length;
}

function nextSlide() {
  goToSlide(activeSlide.value + 1);
}

function prevSlide() {
  goToSlide(activeSlide.value - 1);
}

function startCarousel() {
  stopCarousel();
  carouselTimer = window.setInterval(nextSlide, 6000);
}

function stopCarousel() {
  if (carouselTimer) {
    window.clearInterval(carouselTimer);
    carouselTimer = null;
  }
}

function selectFilter(filter) {
  if (activeFilter.value === filter) return;
  activeFilter.value = filter;
  loading.value = true;
  if (productsTimer) window.clearTimeout(productsTimer);
  productsTimer = window.setTimeout(() => {
    loading.value = false;
  }, 280);
}

function submitNewsletter() {
  const email = newsletterEmail.value.trim();
  if (!email) return;
  window.UiManager.showToast(`¡Gracias por suscribirte con: ${email}! El código WELCOME5 ya está activo.`, 'success');
  newsletterEmail.value = '';
}

onMounted(() => {
  startCarousel();
  productsTimer = window.setTimeout(() => {
    loading.value = false;
  }, 280);
});

onBeforeUnmount(() => {
  stopCarousel();
  if (productsTimer) window.clearTimeout(productsTimer);
});
</script>

<template>
  <!-- HERO BANNER CAROUSEL START -->
  <header class="container my-4">
    <div
      id="heroCarousel"
      class="carousel slide hero-carousel"
      @mouseenter="stopCarousel"
      @mouseleave="startCarousel"
    >
      <div class="carousel-indicators">
        <button
          v-for="(slide, index) in slides"
          :key="'indicator-' + index"
          type="button"
          :class="{ active: activeSlide === index }"
          :aria-current="activeSlide === index ? 'true' : undefined"
          :aria-label="'Diapositiva ' + (index + 1)"
          @click="goToSlide(index)"
        ></button>
      </div>
      <div class="carousel-inner">
        <div v-for="(slide, index) in slides" :key="slide.title" class="carousel-item" :class="{ active: activeSlide === index }">
          <img :src="slide.image" class="d-block w-100" :alt="slide.alt">
          <div class="hero-content">
            <span class="hero-tag">{{ slide.tag }}</span>
            <h1 class="hero-title">{{ slide.title }}</h1>
            <p class="hero-desc">{{ slide.desc }}</p>
            <router-link :to="{ path: '/catalog.html', query: { category: slide.category } }" class="btn btn-primary btn-lg">
              {{ slide.cta }} <i class="fa-solid fa-arrow-right ms-2"></i>
            </router-link>
          </div>
        </div>
      </div>
      <button class="carousel-control-prev" type="button" @click="prevSlide">
        <span class="carousel-control-prev-icon" aria-hidden="true"></span>
        <span class="visually-hidden">Anterior</span>
      </button>
      <button class="carousel-control-next" type="button" @click="nextSlide">
        <span class="carousel-control-next-icon" aria-hidden="true"></span>
        <span class="visually-hidden">Siguiente</span>
      </button>
    </div>
  </header>
  <!-- HERO BANNER CAROUSEL END -->

  <!-- CATEGORIES GRID START -->
  <section class="container my-5">
    <div class="d-flex justify-content-between align-items-center mb-4">
      <h2 class="mb-0">Comprar por categoría</h2>
      <router-link to="/catalog.html" class="btn btn-link text-decoration-none">Ver todo <i class="fa-solid fa-angle-right"></i></router-link>
    </div>
    <div class="row g-4">
      <div v-for="category in categories" :key="category.category" class="col-6 col-md-3">
        <router-link :to="{ path: '/catalog.html', query: { category: category.category } }" class="category-card d-block">
          <img :src="category.image" :alt="category.alt">
          <div class="category-overlay">
            <h4 class="mb-0 fs-5">{{ category.label }}</h4>
          </div>
        </router-link>
      </div>
    </div>
  </section>
  <!-- CATEGORIES GRID END -->

  <!-- RETAIL VALUE SERVICES START -->
  <section class="container my-5">
    <div class="row g-4">
      <div v-for="feature in features" :key="feature.title" class="col-md-6 col-lg-3">
        <div class="feature-box">
          <div class="feature-icon-wrapper"><i class="fa-solid" :class="feature.icon"></i></div>
          <div>
            <h3 class="feature-title">{{ feature.title }}</h3>
            <p class="feature-desc">{{ feature.desc }}</p>
          </div>
        </div>
      </div>
    </div>
  </section>
  <!-- RETAIL VALUE SERVICES END -->

  <!-- TRENDING FEATURED PRODUCTS START -->
  <section class="container my-5">
    <div class="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-3">
      <div>
        <h2 class="mb-1">Productos destacados</h2>
        <p class="text-muted mb-0 small">Las opciones de consumo más populares de hoy</p>
      </div>
      <div class="nav nav-pills gap-2" id="trend-tabs" role="tablist">
        <button type="button" class="nav-link rounded-pill" :class="{ active: activeFilter === 'all' }" @click="selectFilter('all')">Todos</button>
        <button type="button" class="nav-link rounded-pill" :class="{ active: activeFilter === 'Audio' }" @click="selectFilter('Audio')">Audio</button>
        <button type="button" class="nav-link rounded-pill" :class="{ active: activeFilter === 'Mobile' }" @click="selectFilter('Mobile')">Teléfonos</button>
        <button type="button" class="nav-link rounded-pill" :class="{ active: activeFilter === 'Laptops' }" @click="selectFilter('Laptops')">Portátiles</button>
      </div>
    </div>

    <div class="row g-4" id="homepage-products-container">
      <template v-if="loading">
        <ProductGridSkeleton :count="8" />
      </template>
      <template v-else-if="featuredProducts.length === 0">
        <div class="col-12">
          <div class="empty-state py-5">
            <i class="fa-solid fa-box-open empty-state-icon"></i>
            <h3 class="mt-3">Nada que mostrar</h3>
            <p class="text-muted">No se encontraron artículos destacados para esta categoría.</p>
          </div>
        </div>
      </template>
      <template v-else>
        <ProductCard
          v-for="product in featuredProducts"
          :key="product.id"
          :product="product"
          col-class="col-6 col-md-4 col-lg-3 mb-4"
        />
      </template>
    </div>
  </section>
  <!-- TRENDING FEATURED PRODUCTS END -->

  <!-- NEWSLETTER SIGNUP START -->
  <section class="container my-5">
    <div class="newsletter-section text-center p-5">
      <div class="max-width-550 mx-auto px-lg-5">
        <i class="fa-solid fa-paper-plane fa-3x text-primary mb-3"></i>
        <h2 class="newsletter-title mb-2">Suscríbete a nuestro boletín</h2>
        <p class="text-slate-200 mb-4">¡Recibe novedades anticipadas sobre nuevos lanzamientos, alertas de ofertas y códigos de cupón exclusivos!</p>
        <form class="row justify-content-center g-2 js-newsletter-form" @submit.prevent="submitNewsletter">
          <div class="col-sm-8">
            <input v-model="newsletterEmail" type="email" class="form-control rounded-pill py-2.5 px-4 js-news-email" placeholder="Ingresa tu correo electrónico" required>
          </div>
          <div class="col-sm-4">
            <button class="btn btn-primary rounded-pill w-100 py-2.5" type="submit">Suscribirse</button>
          </div>
        </form>
      </div>
    </div>
  </section>
  <!-- NEWSLETTER SIGNUP END -->
</template>
