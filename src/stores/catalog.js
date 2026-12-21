import { defineStore } from 'pinia';
import '../legacy.js';

function cloneProduct(product) {
  return {
    ...product,
    specs: { ...(product.specs || {}) },
    reviews: Array.isArray(product.reviews) ? product.reviews.map((review) => ({ ...review })) : []
  };
}

const initialProducts = Array.isArray(window.PRODUCTS_DB) ? window.PRODUCTS_DB.map(cloneProduct) : [];

export const useCatalogStore = defineStore('catalog', {
  state: () => ({
    products: initialProducts,
    categories: Array.isArray(window.CATEGORIES_DB) ? [...window.CATEGORIES_DB] : [],
    brands: Array.isArray(window.BRANDS_DB) ? [...window.BRANDS_DB] : []
  }),

  getters: {
    categoryLabel: () => (category) => (
      typeof window.getCategoryLabel === 'function' ? window.getCategoryLabel(category) : category
    ),
    productById: (state) => (id) => state.products.find((product) => product.id === Number(id)),
    featuredProducts: (state) => state.products.slice(0, 8)
  },

  actions: {
    queryProducts(filters) {
      if (!window.ProductEngine || typeof window.ProductEngine.queryProducts !== 'function') return [];
      const rawResults = window.ProductEngine.queryProducts(filters || {});
      const byId = new Map(this.products.map((product) => [product.id, product]));
      return rawResults.map((product) => byId.get(product.id)).filter(Boolean);
    },

    getRelatedProducts(productId, limit = 4) {
      if (!window.ProductEngine || typeof window.ProductEngine.getRelatedProducts !== 'function') return [];
      const rawResults = window.ProductEngine.getRelatedProducts(Number(productId), limit);
      const byId = new Map(this.products.map((product) => [product.id, product]));
      return rawResults.map((product) => byId.get(product.id)).filter(Boolean);
    },

    addReview(productId, review) {
      const id = Number(productId);
      const success = window.ProductEngine.addProductReview(id, review);
      if (!success) return false;

      const rawProduct = window.ProductEngine.getProductById(id);
      const target = this.products.find((product) => product.id === id);
      if (rawProduct && target) {
        target.rating = rawProduct.rating;
        target.reviews = rawProduct.reviews.map((item) => ({ ...item }));
      }
      return true;
    }
  }
});
