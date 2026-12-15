<script lang="ts" setup>
import type { MallSfLogisticsApi } from '#/api/mall/trade/logistics/sf';

import { ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { Page } from '@vben/common-ui';
import { formatDateTime } from '@vben/utils';

import {
  Button,
  Drawer,
  message,
  Popconfirm,
  Space,
  Table,
  Tag,
  Timeline,
  TimelineItem,
} from 'ant-design-vue';

import {
  cancelSfWaybill,
  getPrintDevices,
  getSfWaybills,
  getSfWaybillTrace,
  reprintSfWaybill,
  syncSfWaybillTrace,
} from '#/api/mall/trade/logistics/sf';

import { getTradeOrderDetailRoute } from '../../order-navigation';

const waybills = ref<MallSfLogisticsApi.Waybill[]>([]);
const deviceNames = ref(new Map<number, string>());
const traces = ref<MallSfLogisticsApi.Trace[]>([]);
const traceOpen = ref(false);
const route = useRoute();
const { push } = useRouter();
const submitting = ref(new Set<number>());
const loading = ref(false);
let loadVersion = 0;
const columns = [
  { title: '订单号', dataIndex: 'orderNo' },
  { title: '履约商家', dataIndex: 'merchantName' },
  { title: '顺丰运单号', dataIndex: 'waybillNo' },
  { title: '运单状态', key: 'status' },
  { title: '打印状态', key: 'printStatus' },
  { title: '发货状态', key: 'deliveryStatus' },
  { title: '设备', key: 'device' },
  { title: '错误', dataIndex: 'errorMessage' },
  { title: '操作', key: 'actions', width: 220 },
];
async function load() {
  const version = ++loadVersion;
  const raw = route.query.orderId;
  const orderId = raw === undefined ? undefined : Number(raw);
  if (
    orderId !== undefined &&
    (!Number.isSafeInteger(orderId) || orderId <= 0)
  ) {
    waybills.value = [];
    loading.value = false;
    return;
  }
  loading.value = true;
  try {
    const rows = await getSfWaybills(orderId);
    if (version !== loadVersion) return;
    waybills.value = rows;
  } finally {
    if (version === loadVersion) loading.value = false;
  }
  const devices = await getPrintDevices().catch(() => []);
  deviceNames.value = new Map(
    devices
      .filter((device) => device.id !== undefined)
      .map((device) => [
        device.id!,
        device.deviceName || `PrintStation-${device.id}`,
      ]),
  );
}
function color(status?: string) {
  if (status === 'SUCCESS' || status === 'CREATED' || status === 'DELIVERED') {
    return 'green';
  }
  if (status === 'FAILED' || status === 'CONFLICT') return 'red';
  if (status === 'UNKNOWN') return 'orange';
  return 'blue';
}
function statusValue(record: Record<string, any>, key?: number | string) {
  return key === undefined ? undefined : String(record[key] ?? '');
}
function asWaybill(record: Record<string, any>) {
  return record as MallSfLogisticsApi.Waybill;
}
function openOrderDetail(orderId: number) {
  push(getTradeOrderDetailRoute(orderId));
}
async function cancel(record: MallSfLogisticsApi.Waybill) {
  await cancelSfWaybill(record.id);
  message.success('运单已取消');
  await load();
}
async function reprint(record: MallSfLogisticsApi.Waybill) {
  if (submitting.value.has(record.id)) return;
  submitting.value.add(record.id);
  try {
    const task = await reprintSfWaybill(record.id);
    Object.assign(record, task);
    message.success(`已提交运单 ${record.waybillNo} 的补打任务`);
  } finally {
    submitting.value.delete(record.id);
  }
}
async function showTrace(record: MallSfLogisticsApi.Waybill, sync = false) {
  traces.value = sync
    ? await syncSfWaybillTrace(record.id)
    : await getSfWaybillTrace(record.id);
  traceOpen.value = true;
}
watch(
  () => [route.name, route.query.orderId] as const,
  ([name]) => {
    ++loadVersion;
    waybills.value = [];
    if (name === 'TradeSfLogisticsWaybills') void load();
  },
  { immediate: true },
);
</script>

<template>
  <Page auto-content-height title="运单管理">
    <Space class="mb-3">
      <span v-if="route.query.orderId">当前订单的顺丰运单</span>
      <Button @click="load">刷新</Button>
    </Space>
    <Table
      row-key="id"
      :columns="columns"
      :loading="loading"
      :locale="{
        emptyText: route.query.orderId ? '该订单暂无顺丰运单' : '暂无运单',
      }"
      :data-source="waybills"
      :pagination="{ pageSize: 20 }"
    >
      <template #bodyCell="{ column, record }">
        <template
          v-if="
            ['status', 'printStatus', 'deliveryStatus'].includes(
              String(column.key),
            )
          "
        >
          <Tag :color="color(statusValue(record, column.key))">
            {{ statusValue(record, column.key) || '-' }}
          </Tag>
        </template>
        <template v-else-if="column.dataIndex === 'orderNo'">
          <Button
            type="link"
            class="p-0"
            @click="openOrderDetail(record.orderId)"
          >
            {{ record.orderNo }}
          </Button>
        </template>
        <template v-else-if="column.key === 'actions'">
          <Space wrap>
            <Button type="link" @click="showTrace(asWaybill(record))">
              轨迹
            </Button>
            <Button type="link" @click="showTrace(asWaybill(record), true)">
              同步
            </Button>
            <Popconfirm
              v-access:code="['trade:logistics:sf-waybill:reprint']"
              v-if="record.reprintable"
              :title="`确认使用原运单号 ${record.waybillNo} 再打印一张面单？`"
              @confirm="reprint(asWaybill(record))"
            >
              <Button type="link" :loading="submitting.has(record.id)">
                {{ record.printStatus === 'SUCCESS' ? '补打面单' : '人工重打' }}
              </Button>
            </Popconfirm>
            <Popconfirm
              v-if="record.cancellable"
              title="确认取消该顺丰运单？取消后不会继续打印。"
              @confirm="cancel(asWaybill(record))"
            >
              <Button type="link" danger>取消</Button>
            </Popconfirm>
          </Space>
        </template>
        <template v-else-if="column.key === 'device'">
          {{
            deviceNames.get(record.deviceId) ||
            (record.deviceId ? `PrintStation-${record.deviceId}` : '-')
          }}
        </template>
      </template>
    </Table>
    <Drawer v-model:open="traceOpen" title="顺丰物流轨迹" width="520">
      <Timeline>
        <TimelineItem
          v-for="item in traces"
          :key="item.id"
          :label="formatDateTime(item.operateTime) || '-'"
        >
          {{ item.content }}{{ item.location ? ` · ${item.location}` : '' }}
        </TimelineItem>
      </Timeline>
    </Drawer>
  </Page>
</template>
