<script lang="ts" setup>
import type { MallSfLogisticsApi } from '#/api/mall/trade/logistics/sf';

import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import { Page } from '@vben/common-ui';
import { formatDateTime } from '@vben/utils';

import { Button, Table, Tag } from 'ant-design-vue';

import { getPrintDevices, getPrintTasks } from '#/api/mall/trade/logistics/sf';

import { getTradeOrderDetailRoute } from '../../order-navigation';

const tasks = ref<MallSfLogisticsApi.PrintTask[]>([]);
const deviceNames = ref(new Map<number, string>());
const { push } = useRouter();
const columns = [
  { title: 'Job ID', dataIndex: 'jobId' },
  { title: '订单', dataIndex: 'orderId' },
  { title: '设备', key: 'device' },
  { title: '状态', key: 'status' },
  { title: '自动重试', key: 'retryCount' },
  { title: '纸张', key: 'paper' },
  { title: '租约到期', dataIndex: 'leaseExpireTime' },
  { title: '错误', dataIndex: 'lastError' },
  { title: '创建时间', dataIndex: 'createTime' },
];
async function load() {
  const nextTasks = await getPrintTasks();
  tasks.value = nextTasks;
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
function color(status: string) {
  if (status === 'SUCCESS') return 'green';
  if (status === 'FAILED') return 'red';
  if (status === 'UNKNOWN') return 'orange';
  return 'blue';
}
function openOrderDetail(orderId: number) {
  push(getTradeOrderDetailRoute(orderId));
}
onMounted(load);
</script>

<template>
  <Page auto-content-height title="打印任务">
    <div class="mb-3"><Button @click="load">刷新</Button></div>
    <Table
      row-key="id"
      :columns="columns"
      :data-source="tasks"
      :pagination="{ pageSize: 20 }"
    >
      <template #bodyCell="{ column, record, text }">
        <template v-if="column.dataIndex === 'orderId' && record.orderId">
          <Button
            type="link"
            class="p-0"
            @click="openOrderDetail(record.orderId)"
          >
            {{ record.orderId }}
          </Button>
        </template>
        <template v-else-if="column.key === 'status'">
          <Tag :color="color(record.status)">
            {{ record.status }}
          </Tag>
        </template>
        <template
          v-else-if="
            column.dataIndex === 'leaseExpireTime' ||
            column.dataIndex === 'createTime'
          "
        >
          {{ formatDateTime(text) || '-' }}
        </template>
        <template v-else-if="column.key === 'paper'">
          {{ record.paperWidthMm }}×{{ record.paperHeightMm }} mm /
          {{ record.dpi }} DPI
        </template>
        <template v-else-if="column.key === 'retryCount'">
          {{ record.autoRetryCount || 0 }} / 3
        </template>
        <template v-else-if="column.key === 'device'">
          {{
            deviceNames.get(record.deviceId) ||
            (record.deviceId ? `PrintStation-${record.deviceId}` : '-')
          }}
        </template>
      </template>
    </Table>
  </Page>
</template>
