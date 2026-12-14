<script setup lang="ts">
import type { MallAfterSaleApi } from '#/api/mall/trade/afterSale';

import { Descriptions, Timeline } from 'ant-design-vue';

import { formatShipmentTime } from './shipment-time';

defineProps<{
  carrier?: string;
  logisticsNo?: string;
  traces?: MallAfterSaleApi.ReturnShipment['traces'];
}>();
</script>

<template>
  <div v-if="logisticsNo || traces?.length" class="mb-4">
    <Descriptions
      v-if="logisticsNo"
      title="退货物流"
      bordered
      size="small"
      :column="2"
    >
      <Descriptions.Item label="快递公司">
        {{ carrier || '-' }}
      </Descriptions.Item>
      <Descriptions.Item label="退货单号">{{ logisticsNo }}</Descriptions.Item>
    </Descriptions>
    <Timeline v-if="traces?.length" class="mt-4">
      <Timeline.Item
        v-for="(trace, index) in traces"
        :key="index"
        :label="formatShipmentTime(trace.occurredTime ?? trace.operateTime)"
      >
        {{ trace.description || trace.content }}
        <span v-if="trace.location"> · {{ trace.location }}</span>
      </Timeline.Item>
    </Timeline>
  </div>
</template>
