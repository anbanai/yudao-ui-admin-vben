<script setup lang="ts">
import type { MerchantWorkbenchApi } from '#/api/merchant/workbench';

import { onMounted, ref } from 'vue';

import { TradeOrderStatusEnum } from '@vben/constants';
import { formatDateTime } from '@vben/utils';

import { Alert, Button, Descriptions, Modal, Spin } from 'ant-design-vue';

import { getMerchantOrderDetail } from '#/api/merchant/workbench';

const props = defineProps<{ subOrderId: number }>();
const emit = defineEmits<{ close: [] }>();
const detail = ref<MerchantWorkbenchApi.OrderDetail>();
const loading = ref(false);

async function load() {
  loading.value = true;
  try {
    detail.value = await getMerchantOrderDetail(props.subOrderId);
  } catch {
    detail.value = undefined;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <Modal open title="履约订单详情" :footer="null" @cancel="emit('close')">
    <Spin v-if="loading" />
    <Descriptions v-else-if="detail" :column="1" bordered size="small">
      <Descriptions.Item label="履约单号">
        {{ detail.subOrder.no }}
      </Descriptions.Item>
      <Descriptions.Item label="订单号">{{ detail.orderNo }}</Descriptions.Item>
      <Descriptions.Item label="履约状态">
        {{
          Object.values(TradeOrderStatusEnum).find(
            (item) => item.status === detail?.subOrder.status,
          )?.name || '未知状态'
        }}
      </Descriptions.Item>
      <Descriptions.Item label="物流单号">
        {{ detail.subOrder.logisticsNo || '—' }}
      </Descriptions.Item>
      <Descriptions.Item
        v-if="detail.subOrder.shippingCardName"
        label="寄件月结卡"
      >
        {{ detail.subOrder.shippingCardName }}
      </Descriptions.Item>
      <Descriptions.Item v-if="detail.subOrder.senderCity" label="发货城市">
        {{ detail.subOrder.senderCity }}
      </Descriptions.Item>
      <Descriptions.Item label="发货时间">
        {{ formatDateTime(detail.subOrder.deliveryTime) || '—' }}
      </Descriptions.Item>
      <Descriptions.Item label="收件人">
        {{ detail.receiver?.name || '—' }}
      </Descriptions.Item>
      <Descriptions.Item label="手机号">
        {{ detail.receiver?.mobile || '—' }}
      </Descriptions.Item>
      <Descriptions.Item label="详细地址">
        {{ detail.receiver?.detailAddress || '—' }}
      </Descriptions.Item>
      <Descriptions.Item label="商品">
        <div v-for="item in detail.items" :key="item.id">
          {{ item.spuName }} × {{ item.count }}
        </div>
      </Descriptions.Item>
      <Descriptions.Item v-if="detail.buyerRemark" label="买家备注">
        {{ detail.buyerRemark }}
      </Descriptions.Item>
    </Descriptions>
    <Alert v-else type="error" message="订单详情加载失败">
      <template #action>
        <Button size="small" @click="load">重试</Button>
      </template>
    </Alert>
  </Modal>
</template>
