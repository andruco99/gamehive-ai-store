<script setup>
import { computed } from 'vue';

const props = defineProps({
  rating: {
    type: Number,
    default: 0
  }
});

const fullStars = computed(() => Math.floor(Number(props.rating) || 0));
const halfStar = computed(() => ((Number(props.rating) || 0) % 1 >= 0.5 ? 1 : 0));
const emptyStars = computed(() => Math.max(0, 5 - fullStars.value - halfStar.value));
</script>

<template>
  <template v-for="n in fullStars" :key="'full-' + n">
    <i class="fa-solid fa-star"></i>
  </template>
  <i v-if="halfStar" class="fa-solid fa-star-half-stroke"></i>
  <template v-for="n in emptyStars" :key="'empty-' + n">
    <i class="fa-regular fa-star"></i>
  </template>
</template>
