<script setup lang="ts">
import type { CouponCardProperty } from './config';

import type { MallCouponTemplateApi } from '#/api/mall/promotion/coupon/couponTemplate';

import { computed, ref, watch } from 'vue';

import { getCouponTemplateList } from '#/api/mall/promotion/coupon/couponTemplate';

import Artwork from '../newcomer-coupon/artwork.vue';

/** 优惠劵卡片 */
defineOptions({ name: 'CouponCard' });

/** 定义属性 */
const props = defineProps<{ property: CouponCardProperty }>();

const couponList = ref<MallCouponTemplateApi.CouponTemplate[]>([]); // 优惠劵列表
const ordinaryCoupons = computed(() =>
  couponList.value.filter((coupon) => !coupon.newcomerOnly),
);
const newcomerCoupons = computed(() =>
  couponList.value.filter((coupon) => coupon.newcomerOnly),
);
const columnCount = computed(() => props.property.columns || 1);
const spacing = computed(() => props.property.space || 0);
const couponWidth = computed(
  () =>
    `calc(${100 / columnCount.value}% - ${(spacing.value * (columnCount.value - 1)) / columnCount.value}px)`,
);

/** 监听优惠券 ID 变化，加载优惠券列表 */
watch(
  () => props.property.couponIds,
  async (ids, _, onCleanup) => {
    let active = true;
    onCleanup(() => {
      active = false;
    });
    couponList.value = [];
    if (ids?.length) {
      const result = await getCouponTemplateList(ids);
      if (active) couponList.value = result;
    }
  },
  {
    immediate: true,
    deep: true,
  },
);
</script>

<template>
  <div class="z-10 min-h-8 overflow-x-auto">
    <div
      v-if="ordinaryCoupons.length"
      class="flex flex-row items-center"
      :style="{ gap: `${spacing}px` }"
    >
      <Artwork
        v-for="coupon in ordinaryCoupons"
        :key="coupon.id"
        :button="property.button"
        :vertical="columnCount === 2"
        :image="property.couponImages?.[coupon.id]?.trim()"
        class="shrink-0"
        :style="{ width: couponWidth }"
      />
    </div>
    <Artwork
      v-for="coupon in newcomerCoupons"
      :key="coupon.id"
      newcomer
      :button="property.button"
      :image="property.couponImages?.[coupon.id]?.trim()"
    />
  </div>
</template>
