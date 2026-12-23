<script setup lang="ts">
import type { MallAfterSaleApi } from '#/api/mall/trade/afterSale';

import { computed, ref, watch } from 'vue';

import {
  DeliveryTypeEnum,
  DICT_TYPE,
  TradeOrderStatusEnum,
} from '@vben/constants';
import { fenToYuan } from '@vben/utils';

import { Button, Card, Descriptions, Tag } from 'ant-design-vue';

import { getAfterSaleOrderShipment } from '#/api/mall/trade/afterSale';
import { DictTag } from '#/components/dict-tag';

import { formatShipmentTime } from './shipment-time';

const props = defineProps<{ afterSale: MallAfterSaleApi.AfterSale }>();
const columns = { xs: 1, sm: 2, lg: 3 };
const order = computed(() => props.afterSale.order);
const pickup = computed(
  () => order.value?.deliveryType === DeliveryTypeEnum.PICK_UP.type,
);
const shipment = ref<MallAfterSaleApi.OrderShipment>();
const loading = ref(false);
const failed = ref(false);
const trackable = computed(() =>
  Boolean(
    props.afterSale.id &&
    !pickup.value &&
    shipment.value?.maskedWaybillNo &&
    shipment.value.carrier,
  ),
);

watch(
  () => props.afterSale,
  (sale) => {
    shipment.value = sale.order?.shipment;
    failed.value = false;
    loading.value = false;
    if (trackable.value) void refreshShipment();
  },
  { immediate: true },
);

async function refreshShipment() {
  const sale = props.afterSale;
  if (!sale.id || loading.value) return;
  loading.value = true;
  failed.value = false;
  try {
    const result = await getAfterSaleOrderShipment(sale.id);
    if (sale !== props.afterSale) return;
    if (result) shipment.value = result;
    else failed.value = true;
  } catch {
    if (sale === props.afterSale) failed.value = true;
  } finally {
    if (sale === props.afterSale) loading.value = false;
  }
}

const fulfillment = computed(() => {
  const parcel = shipment.value;
  if (!parcel) return '暂无履约信息';
  if (parcel.receiveTime) return pickup.value ? '已自提' : '已收货';
  if (parcel.noExpress) return '无需快递';
  if (!pickup.value && parcel.deliveryTime) return '已发货';
  const status = Object.values(TradeOrderStatusEnum).find(
    (item) => item.status === parcel.status,
  );
  if (pickup.value && status === TradeOrderStatusEnum.UNDELIVERED) {
    return '待自提';
  }
  return status?.name ?? '暂无履约信息';
});

function amount(value?: number) {
  return typeof value === 'number' ? `¥${fenToYuan(value)}` : '-';
}
</script>

<template>
  <Card title="原始订单信息" size="small">
    <Descriptions :column="columns" size="small">
      <Descriptions.Item label="订单号">
        {{ order?.no || afterSale.orderNo || '-' }}
      </Descriptions.Item>
      <Descriptions.Item label="主订单状态">
        <DictTag
          v-if="order?.status != null"
          :type="DICT_TYPE.TRADE_ORDER_STATUS"
          :value="order.status"
        />
        <span v-else>暂无订单信息</span>
      </Descriptions.Item>
      <Descriptions.Item label="下单时间">
        {{ formatShipmentTime(order?.createTime) }}
      </Descriptions.Item>
      <Descriptions.Item label="支付状态">
        <Tag
          v-if="order?.payStatus != null"
          :color="order.payStatus ? 'success' : 'default'"
        >
          {{ order.payStatus ? '已支付' : '未支付' }}
        </Tag>
        <span v-else>-</span>
        <span v-if="order?.payStatus && order.payChannelName">
          {{ order.payChannelName }}
        </span>
      </Descriptions.Item>
      <Descriptions.Item label="订单实付">
        {{ order?.payStatus ? amount(order.payPrice) : '-' }}
      </Descriptions.Item>
      <Descriptions.Item label="累计已退">
        {{ amount(order?.refundPrice) }}
      </Descriptions.Item>
      <Descriptions.Item label="订单类型">
        <DictTag :type="DICT_TYPE.TRADE_ORDER_TYPE" :value="order?.type" />
      </Descriptions.Item>
      <Descriptions.Item label="订单来源">
        <DictTag :type="DICT_TYPE.TERMINAL" :value="order?.terminal" />
      </Descriptions.Item>
      <Descriptions.Item label="支付时间">
        {{ formatShipmentTime(order?.payTime) }}
      </Descriptions.Item>
    </Descriptions>
    <Descriptions class="mt-2" :column="columns" size="small">
      <Descriptions.Item label="收货人">
        {{ order?.receiverName || '-' }}
      </Descriptions.Item>
      <Descriptions.Item label="联系电话">
        {{ order?.receiverMobile || '-' }}
      </Descriptions.Item>
      <Descriptions.Item label="收货地址">
        {{
          [order?.receiverAreaName, order?.receiverDetailAddress]
            .filter(Boolean)
            .join(' ') || '-'
        }}
      </Descriptions.Item>
    </Descriptions>
    <div class="mt-3 flex items-center justify-between border-t pt-3">
      <span class="font-medium">原订单物流（本次售后商品）</span>
      <Button
        v-if="trackable"
        type="link"
        size="small"
        :loading="loading"
        @click="refreshShipment"
      >
        刷新物流
      </Button>
    </div>
    <Descriptions class="mt-2" :column="columns" size="small">
      <Descriptions.Item label="配送方式">
        <DictTag
          :type="DICT_TYPE.TRADE_DELIVERY_TYPE"
          :value="order?.deliveryType"
        />
      </Descriptions.Item>
      <Descriptions.Item :label="pickup ? '自提状态' : '发货状态'">
        <Tag :color="shipment?.deliveryTime ? 'processing' : 'default'">
          {{ fulfillment }}
        </Tag>
      </Descriptions.Item>
      <Descriptions.Item v-if="!pickup" label="发货时间">
        {{ formatShipmentTime(shipment?.deliveryTime) }}
      </Descriptions.Item>
      <Descriptions.Item v-if="!pickup && shipment?.carrier" label="承运商">
        {{ shipment.carrier }}
      </Descriptions.Item>
      <Descriptions.Item
        v-if="!pickup && shipment?.maskedWaybillNo"
        label="物流单号"
      >
        {{ shipment.maskedWaybillNo }}
      </Descriptions.Item>
      <Descriptions.Item v-if="trackable" label="最新物流">
        <span v-if="failed">物流查询失败</span>
        <span v-else-if="loading">查询中…</span>
        <span v-else>
          {{ shipment?.trackStatus || '暂无物流轨迹' }}
          <span v-if="shipment?.trackTime">
            · {{ formatShipmentTime(shipment.trackTime) }}
          </span>
        </span>
      </Descriptions.Item>
      <Descriptions.Item
        v-if="pickup || shipment?.receiveTime || shipment?.deliveryTime"
        :label="pickup ? '自提时间' : '收货时间'"
      >
        {{ formatShipmentTime(shipment?.receiveTime) }}
      </Descriptions.Item>
    </Descriptions>
  </Card>
</template>
