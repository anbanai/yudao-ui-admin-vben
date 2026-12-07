<script lang="ts" setup>
import type { MallOrderApi } from '#/api/mall/trade/order';

import { formatDateTime } from '@vben/utils';

import { Tag } from 'ant-design-vue';

defineProps<{ shipping: MallOrderApi.WechatShipping }>();

const statusLabels = {
  MANUAL_REQUIRED: '待人工核查',
  PENDING: '待同步',
  RETRY: '待重试',
  SYNCED: '已同步',
};
const statusColors = {
  MANUAL_REQUIRED: 'orange',
  PENDING: 'default',
  RETRY: 'blue',
  SYNCED: 'green',
};
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
    <Tag :color="statusColors[shipping.status]">
      {{ statusLabels[shipping.status] ?? '未知状态' }}
    </Tag>
    <span v-if="shipping.attempts > 0">上报次数 {{ shipping.attempts }}</span>
    <span v-if="shipping.errorCode">错误码 {{ shipping.errorCode }}</span>
    <span v-if="shipping.nextRetryTime">
      下次重试 {{ formatDateTime(shipping.nextRetryTime) }}
    </span>
    <slot></slot>
  </div>
</template>
