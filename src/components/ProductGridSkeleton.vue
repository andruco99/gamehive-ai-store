<script setup>
defineProps({
  count: {
    type: Number,
    default: 8
  },
  colClass: {
    type: String,
    default: 'col-6 col-md-4 col-lg-3 mb-4'
  }
});
</script>

<template>
  <template v-for="n in count" :key="'skeleton-' + n">
    <div :class="colClass">
      <div class="skeleton-box p-3">
        <div class="skeleton-image mb-3 rounded"></div>
        <div class="skeleton-text title"></div>
        <div class="skeleton-text mb-3" style="width: 50%;"></div>
        <div class="d-flex justify-content-between align-items-center mt-3">
          <div class="skeleton-text price"></div>
          <div class="skeleton-text" style="width: 32px; height: 32px; border-radius: 50%;"></div>
        </div>
      </div>
    </div>
  </template>
</template>
