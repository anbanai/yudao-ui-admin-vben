<script setup lang="ts">
import type { NewcomerCouponProperty } from './config';

import type { MallCouponTemplateApi } from '#/api/mall/promotion/coupon/couponTemplate';

import { ref, watch } from 'vue';

import { CouponTemplateTakeTypeEnum } from '@vben/constants';

import { getCouponTemplate } from '#/api/mall/promotion/coupon/couponTemplate';

import Artwork from './artwork.vue';

const props = defineProps<{ property: NewcomerCouponProperty }>();
const template = ref<MallCouponTemplateApi.CouponTemplate>();
const error = ref('');
watch(
  () => props.property.templateId,
  async (id, _, onCleanup) => {
    let active = true;
    onCleanup(() => {
      active = false;
    });
    template.value = undefined;
    error.value = '';
    if (!id) return;
    try {
      const result = await getCouponTemplate(id);
      if (!active) return;
      if (
        !result ||
        result.status !== 0 ||
        (result.takeType !== CouponTemplateTakeTypeEnum.REGISTER.type &&
          result.takeType !== CouponTemplateTakeTypeEnum.USER.type)
      ) {
        error.value = '新人券模板不可用';
        return;
      }
      template.value = result;
    } catch {
      if (active) error.value = '模板加载失败';
    }
  },
  { immediate: true },
);
</script>
<template>
  <Artwork
    v-if="template"
    newcomer
    :registration-gift="
      template.takeType === CouponTemplateTakeTypeEnum.REGISTER.type
    "
    :image="property.style?.bgType === 'img' ? property.style.bgImg : undefined"
  />
  <p v-else>
    {{ error || (property.templateId ? '正在读取模板' : '请选择新人券模板') }}
  </p>
</template>
