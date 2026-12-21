import { defineStore } from 'pinia';
import '../legacy.js';

let authListenerAttached = false;

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null
  }),

  getters: {
    isLoggedIn: (state) => Boolean(state.user),
    addresses: (state) => (state.user && Array.isArray(state.user.addresses) ? state.user.addresses : [])
  },

  actions: {
    init() {
      if (!authListenerAttached) {
        window.addEventListener('cf-auth-updated', () => this.sync());
        authListenerAttached = true;
      }
      this.sync();
    },

    sync() {
      const user = window.AuthManager.getCurrentUser();
      this.user = user ? { ...user, addresses: (user.addresses || []).map((address) => ({ ...address })) } : null;
    },

    login(email, password) {
      const result = window.AuthManager.login(email, password);
      this.sync();
      return result;
    },

    register(name, email, password) {
      const result = window.AuthManager.register(name, email, password);
      this.sync();
      return result;
    },

    logout() {
      const result = window.AuthManager.logout();
      this.sync();
      return result;
    },

    updateProfile(profileData) {
      const result = window.AuthManager.updateProfile(profileData);
      this.sync();
      return result;
    },

    saveAddress(address) {
      const result = window.AuthManager.saveAddress(address);
      this.sync();
      return result;
    },

    deleteAddress(addressId) {
      const result = window.AuthManager.deleteAddress(addressId);
      this.sync();
      return result;
    }
  }
});
