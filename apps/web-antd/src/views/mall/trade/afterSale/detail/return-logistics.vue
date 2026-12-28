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
  <section
    v-if="logisticsNo || traces?.length || $slots.extra"
    class="@container mb-4 rounded-lg border"
  >
    <div class="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
      <div class="flex items-center gap-2">
        <h3 class="text-base font-semibold">
          {{ logisticsNo ? '退货物流' : '退货轨迹' }}
        </h3>
        <span
          v-if="traces?.length"
          class="text-sm text-muted-foreground @max-xs:hidden"
        >
          共 {{ traces.length }} 条
        </span>
      </div>
      <slot name="extra"></slot>
    </div>
    <Descriptions
      v-if="logisticsNo"
      class="!px-4 !pb-1"
      size="small"
      :column="{ xs: 1, sm: 2 }"
    >
      <Descriptions.Item label="快递公司">
        {{ carrier || '-' }}
      </Descriptions.Item>
      <Descriptions.Item label="退货单号">
        <span class="wrap-anywhere">{{ logisticsNo }}</span>
      </Descriptions.Item>
    </Descriptions>
    <div v-if="traces?.length" class="border-t px-5 pt-6">
      <Timeline class="[&_.ant-timeline-item-content]:!min-h-0">
        <Timeline.Item
          v-for="(trace, index) in traces"
          :key="index"
          class="last:!pb-3"
          :color="index === 0 ? 'blue' : 'gray'"
        >
          <div
            class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 wrap-anywhere @2xl:grid-cols-[9rem_6rem_1fr]"
          >
            <span
              class="whitespace-nowrap tabular-nums"
              :class="
                index === 0
                  ? 'font-medium text-primary'
                  : 'text-muted-foreground'
              "
            >
              {{ formatShipmentTime(trace.occurredTime ?? trace.operateTime) }}
            </span>
            <span
              v-if="trace.location"
              class="flex gap-1 text-muted-foreground"
            >
              <span class="icon-[lucide--map-pin] mt-1 shrink-0"></span>
              {{ trace.location }}
            </span>
            <span
              class="col-span-full @2xl:col-span-1 @2xl:col-start-3"
              :class="{ 'font-medium text-foreground': index === 0 }"
            >
              {{ trace.description || trace.content }}
            </span>
          </div>
        </Timeline.Item>
      </Timeline>
    </div>
  </section>
</template>
