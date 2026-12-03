<script lang="ts" setup>
import type { MallSfLogisticsApi } from '#/api/mall/trade/logistics/sf';

import { onMounted, ref } from 'vue';

import { Page } from '@vben/common-ui';
import { formatDateTime } from '@vben/utils';

import { Button, Table } from 'ant-design-vue';

import { getPrintDevices } from '#/api/mall/trade/logistics/sf';

const loading = ref(false);
const devices = ref<MallSfLogisticsApi.Device[]>([]);
const columns = [
  { title: '商家编号', key: 'merchant' },
  { title: '设备名称', dataIndex: 'deviceName' },
  { title: '设备 ID', dataIndex: 'deviceCode' },
  { title: '打印机选择', key: 'printer' },
  { title: '状态', key: 'status' },
  { title: '最近连接', dataIndex: 'lastPollTime' },
];
async function load() {
  loading.value = true;
  try {
    devices.value = await getPrintDevices();
  } finally {
    loading.value = false;
  }
}
onMounted(load);
</script>

<template>
  <Page title="打印设备" auto-content-height>
    <Button class="mb-4" :loading="loading" @click="load">刷新</Button>
    <Table
      row-key="id"
      :data-source="devices"
      :columns="columns"
      :loading="loading"
      :scroll="{ x: 960 }"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'merchant'">
          {{ record.merchantId ?? '未关联商家' }}
        </template>
        <template v-else-if="column.dataIndex === 'lastPollTime'">
          {{ formatDateTime(record.lastPollTime) || '暂无连接记录' }}
        </template>
        <template v-else-if="column.key === 'printer'">
          PrintBridge 当前配置的默认打印机
        </template>
        <template v-else-if="column.key === 'status'">
          {{
            record.status === 0 ? (record.pending ? '待连接' : '启用') : '停用'
          }}
        </template>
      </template>
    </Table>
  </Page>
</template>
