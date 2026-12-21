import { defineStore } from 'pinia';
import '../legacy.js';

function readOrders() {
  try {
    const raw = localStorage.getItem('cf_orders');
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

export const useCheckoutStore = defineStore('checkout', {
  state: () => ({
    orders: readOrders()
  }),

  getters: {
    userOrders: (state) => (email) => {
      if (!email) return [];
      const normalized = String(email).toLowerCase().trim();
      return state.orders.filter((order) => String(order.userEmail || '').toLowerCase().trim() === normalized);
    }
  },

  actions: {
    refresh() {
      this.orders = readOrders();
    },

    placeOrder(checkoutData) {
      const result = window.CheckoutManager.placeOrder(checkoutData);
      this.refresh();
      return result;
    },

    getLatestOrder() {
      return window.CheckoutManager.getLatestOrder();
    }
  }
});
