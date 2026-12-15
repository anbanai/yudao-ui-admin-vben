<script setup lang="ts">
import { ref, watch } from 'vue';

const props = defineProps<{
  button?: { bgColor: string; color: string };
  image?: string;
  newcomer?: boolean;
  registrationGift?: boolean;
  vertical?: boolean;
}>();
const loaded = ref(false);
const failed = ref(false);
watch(
  () => props.image,
  () => {
    loaded.value = false;
    failed.value = false;
  },
);
</script>

<template>
  <div v-if="image && !failed" class="relative">
    <img
      :key="image"
      :src="image"
      alt=""
      class="block h-auto w-full"
      @load="loaded = true"
      @error="failed = true"
    />
    <span v-if="loaded && registrationGift" class="registration-gift">
      注册即送，无需领取
    </span>
    <span
      v-else-if="loaded"
      class="coupon-button"
      :class="{ newcomer, vertical }"
      :style="{
        color: button?.color || '#fff',
        backgroundColor: button ? button.bgColor || 'transparent' : '#b64b35',
      }"
    >
      立即领取
    </span>
  </div>
</template>

<style scoped>
.registration-gift {
  display: block;
  padding: 8px 12px;
  font-size: 13px;
  color: #5c4023;
  text-align: center;
  background: #fff6e5;
}

.coupon-button {
  position: absolute;
  top: 50%;
  right: 8px;
  padding: 0 11px;
  font-size: 11px;
  line-height: 29px;
  white-space: nowrap;
  border-radius: 2.5px;
  transform: translateY(-50%);
}

.newcomer {
  right: 5%;
  box-sizing: border-box;
  width: 66px;
  max-width: 20%;
  padding: 0;
  text-align: center;
}

.vertical {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 25px;
  height: 70px;
  max-height: 100%;
  padding: 0;
  font-size: 12px;
  line-height: 1.2;
  writing-mode: vertical-lr;
}
</style>
