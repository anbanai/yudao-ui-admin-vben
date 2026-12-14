<script setup lang="ts">
import type { MallCouponTemplateApi } from '#/api/mall/promotion/coupon/couponTemplate';
import type { CouponPromotion } from '#/api/mall/promotion/coupon/promotion';

import { onBeforeUnmount, ref } from 'vue';

import { useVbenModal } from '@vben/common-ui';
import { downloadFileFromBlobPart } from '@vben/utils';

import { Input, message } from 'ant-design-vue';

import { createCouponPromotion } from '#/api/mall/promotion/coupon/promotion';
import { getWxaQrcode } from '#/api/member/social';

import { renderCouponPoster } from './coupon-poster';
import { getCouponPosterProducts } from './coupon-poster-data';

const generatingPoster = ref(false);
const template = ref<MallCouponTemplateApi.CouponTemplate>();
const source = ref('admin');
const channel = ref('miniapp');
const result = ref<CouponPromotion>();
const posterUrl = ref('');
let posterBlob: Blob | undefined;
let key = '';

function clearPoster() {
  if (posterUrl.value) URL.revokeObjectURL(posterUrl.value);
  posterUrl.value = '';
  posterBlob = undefined;
}

const [Modal, modalApi] = useVbenModal({
  confirmText: '生成并预览海报',
  cancelText: '取消',
  onOpenChange(open: boolean) {
    if (open) {
      clearPoster();
      template.value =
        modalApi.getData() as MallCouponTemplateApi.CouponTemplate;
      result.value = undefined;
      key = crypto.randomUUID();
      source.value = 'admin';
      channel.value = 'miniapp';
      modalApi.setState({
        cancelText: '取消',
        confirmText: '生成并预览海报',
        showCancelButton: true,
        showConfirmButton: true,
      });
    } else {
      clearPoster();
    }
  },
  async onConfirm() {
    if (result.value && posterBlob) {
      downloadPoster();
      return;
    }
    if (!template.value || generatingPoster.value) return;
    generatingPoster.value = true;
    modalApi.lock();
    try {
      const promotion = await createCouponPromotion({
        templateId: template.value.id,
        source: source.value,
        channel: channel.value,
        idempotencyKey: key,
      });
      // Keep a successfully created promotion so a transient poster-generation
      // failure can be retried without creating a different tracking code.
      result.value = promotion;
      const [code, products] = await Promise.all([
        getWxaQrcode({
          path: 'pages/coupon/detail',
          scene: promotion.shortCode,
          width: 280,
        }),
        getCouponPosterProducts(template.value.id),
      ]);
      posterBlob = await renderCouponPoster(template.value, code, products);
      posterUrl.value = URL.createObjectURL(posterBlob);
      modalApi.setState({
        cancelText: '关闭',
        confirmText: '下载海报',
        showCancelButton: true,
        showConfirmButton: true,
      });
    } catch {
      message.error(
        result.value ? '海报生成失败，请重试' : '推广内容生成失败，请重试',
      );
    } finally {
      generatingPoster.value = false;
      modalApi.unlock();
    }
  },
  onCancel() {
    modalApi.close();
  },
  onClosed: clearPoster,
});

function downloadPoster() {
  if (!posterBlob || !template.value) return;
  downloadFileFromBlobPart({
    fileName: `${template.value.name}-领券海报.png`,
    source: posterBlob,
  });
}

onBeforeUnmount(clearPoster);
</script>
<template>
  <Modal title="优惠券推广" class="coupon-promotion-modal w-[720px]">
    <div v-if="!result || !posterUrl" class="space-y-4">
      <p class="text-base font-medium">模板：{{ template?.name }}</p>
      <div class="space-y-1">
        <p>来源</p>
        <Input
          v-model:value="source"
          aria-label="推广来源"
          :disabled="generatingPoster || !!result"
          :maxlength="64"
        />
      </div>
      <div class="space-y-1">
        <p>渠道</p>
        <Input
          v-model:value="channel"
          aria-label="推广渠道"
          :disabled="generatingPoster || !!result"
          :maxlength="64"
        />
      </div>
      <p v-if="result" role="status" class="text-muted-foreground">
        推广内容已生成，正在准备海报…
      </p>
    </div>
    <div v-else class="flex justify-center">
      <img
        :src="posterUrl"
        :alt="`${template?.name ?? '优惠券'}推广海报`"
        class="max-h-[65vh] max-w-full rounded-lg object-contain shadow-md"
      />
    </div>
  </Modal>
</template>
