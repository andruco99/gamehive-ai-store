import { createRouter, createWebHistory } from 'vue-router';

import HomeView from '../views/HomeView.vue';
import CatalogView from '../views/CatalogView.vue';
import ProductView from '../views/ProductView.vue';
import CartView from '../views/CartView.vue';
import CheckoutView from '../views/CheckoutView.vue';
import AuthView from '../views/AuthView.vue';
import DashboardView from '../views/DashboardView.vue';

const routes = [
  { path: '/', name: 'home', component: HomeView, meta: { title: 'Inicio | CommerceFlow' } },
  { path: '/index.html', redirect: '/' },
  { path: '/catalog.html', alias: '/catalog', name: 'catalog', component: CatalogView, meta: { title: 'Catálogo | CommerceFlow' } },
  { path: '/product.html', alias: '/product', name: 'product', component: ProductView, meta: { title: 'Producto | CommerceFlow' } },
  { path: '/product/:id', redirect: (to) => ({ path: '/product.html', query: { id: to.params.id } }) },
  { path: '/cart.html', alias: '/cart', name: 'cart', component: CartView, meta: { title: 'Carrito | CommerceFlow' } },
  { path: '/checkout.html', alias: '/checkout', name: 'checkout', component: CheckoutView, meta: { title: 'Pago | CommerceFlow' } },
  { path: '/auth.html', alias: '/auth', name: 'auth', component: AuthView, meta: { title: 'Cuenta | CommerceFlow' } },
  { path: '/dashboard.html', alias: '/dashboard', name: 'dashboard', component: DashboardView, meta: { title: 'Panel de usuario | CommerceFlow' } },
  { path: '/:pathMatch(.*)*', redirect: '/' }
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition;
    if (to.hash) return { el: to.hash, behavior: 'smooth' };
    return { top: 0 };
  }
});

router.afterEach((to) => {
  if (to.meta && to.meta.title) document.title = to.meta.title;
});

export default router;
