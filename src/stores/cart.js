import { defineStore } from 'pinia';
import '../legacy.js';

let cartListenerAttached = false;

export const useCartStore = defineStore('cart', {
  state: () => ({
    items: [],
    promoCode: ''
  }),

  getters: {
    count: (state) => state.items.reduce((total, item) => total + Number(item.quantity || 0), 0),
    isEmpty: (state) => state.items.length === 0,
    totals: (state) => {
      // Se referencia state.items para recalcular cuando cambia el carrito,
      // reutilizando la lógica de precios de CartManager.
      void state.items;
      return window.CartManager.getTotals(state.promoCode || '');
    }
  },

  actions: {
    init() {
      if (!cartListenerAttached) {
        window.addEventListener('cf-cart-updated', () => this.sync());
        cartListenerAttached = true;
      }
      try {
        const savedPromo = sessionStorage.getItem('cf_active_promo');
        if (savedPromo === 'SAVE10' || savedPromo === 'WELCOME5') this.promoCode = savedPromo;
      } catch (error) {
        // sessionStorage puede no estar disponible; se continúa sin cupón.
      }
      this.sync();
    },

    sync() {
      const items = window.CartManager.getCart() || [];
      this.items = items.map((item) => ({
        ...item,
        selectedSpecs: { ...(item.selectedSpecs || {}) }
      }));
    },

    addItem(productId, quantity = 1, selectedSpecs = {}) {
      const result = window.CartManager.addItem(productId, quantity, selectedSpecs);
      this.sync();
      return result;
    },

    removeItem(productId, selectedSpecs = {}) {
      const result = window.CartManager.removeItem(productId, selectedSpecs);
      this.sync();
      return result;
    },

    updateQuantity(productId, quantity, selectedSpecs = {}) {
      const result = window.CartManager.updateQuantity(productId, quantity, selectedSpecs);
      this.sync();
      return result;
    },

    clearCart() {
      window.CartManager.clearCart();
      this.sync();
    },

    applyPromoCode(rawCode) {
      const code = String(rawCode || '').trim().toUpperCase();
      if (code === 'SAVE10' || code === 'WELCOME5') {
        this.promoCode = code;
        try { sessionStorage.setItem('cf_active_promo', code); } catch (error) { /* sin almacenamiento */ }
        return { success: true, code };
      }
      this.promoCode = '';
      try { sessionStorage.removeItem('cf_active_promo'); } catch (error) { /* sin almacenamiento */ }
      return { success: false, code };
    },

    clearPromo() {
      this.promoCode = '';
      try { sessionStorage.removeItem('cf_active_promo'); } catch (error) { /* sin almacenamiento */ }
    },

    getTotals(promoCode) {
      return window.CartManager.getTotals(promoCode != null ? promoCode : (this.promoCode || ''));
    }
  }
});
