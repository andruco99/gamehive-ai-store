<script setup>
defineProps({
  message: {
    type: String,
    default: 'No hay elementos para mostrar.'
  },
  iconClass: {
    type: String,
    default: 'fa-shopping-cart'
  },
  title: {
    type: String,
    default: 'Nada que mostrar'
  }
});
</script>

<template>
  <div class="empty-state py-5">
    <i class="fa-solid empty-state-icon" :class="iconClass"></i>
    <h3 class="mt-3">{{ title }}</h3>
    <p class="text-muted">{{ message }}</p>
    <router-link to="/catalog.html" class="btn btn-primary mt-3">
      <i class="fa-solid fa-bag-shopping me-2"></i> Explorar productos
    </router-link>
  </div>
</template>
