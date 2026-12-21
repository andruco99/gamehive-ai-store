import { defineStore } from 'pinia';
import '../legacy.js';

let wishlistListenerAttached = false;

export const useWishlistStore = defineStore('wishlist', {
  state: () => ({
    ids: []
  }),

  getters: {
    count: (state) => state.ids.length,
    has: (state) => (productId) => state.ids.includes(Number(productId))
  },

  actions: {
    init() {
      if (!wishlistListenerAttached) {
        window.addEventListener('cf-wishlist-updated', () => this.sync());
        wishlistListenerAttached = true;
      }
      this.sync();
    },

    sync() {
      const ids = window.WishlistManager.getWishlist() || [];
      this.ids = ids.map((id) => Number(id));
    },

    toggleItem(productId) {
      const added = window.WishlistManager.toggleItem(productId);
      this.sync();
      return added;
    }
  }
});
