<script setup lang="ts">
defineProps<{
  button?: { bgColor: string; color: string };
  image?: string;
}>();
</script>

<template>
  <div class="relative" :class="{ 'min-h-10': !image }">
    <img v-if="image" :src="image" alt="" class="block h-auto w-full" />
    <span
      class="absolute right-2 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-sm px-3 text-xs leading-7"
      :style="{
        color: button?.color || '#fff',
        backgroundColor: button ? button.bgColor || 'transparent' : '#b64b35',
      }"
    >
      立即领取
    </span>
  </div>
</template>
