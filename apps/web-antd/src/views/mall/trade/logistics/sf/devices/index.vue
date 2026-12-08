<script lang="ts" setup>
import type { SfPaperSpecValue } from '../paper-spec';

import type { MallSfLogisticsApi } from '#/api/mall/trade/logistics/sf';

import { onMounted, ref, watch } from 'vue';

import { Page } from '@vben/common-ui';
import { downloadFileFromBlobPart, formatDateTime } from '@vben/utils';

import { useNow } from '@vueuse/core';
import {
  Alert,
  Button,
  message,
  Select,
  Space,
  Table,
  Tag,
} from 'ant-design-vue';

import { getSimpleMerchantList } from '#/api/mall/product/merchant';
import {
  enrollPrintDevice,
  getMerchantSfSupportedPaperSpecs,
  getPrintDevices,
  testPrintDevice,
} from '#/api/mall/trade/logistics/sf';

import { getSfPaperSpec, SF_PAPER_SPEC_OPTIONS } from '../paper-spec';
import { getDeviceConnectionState } from './setup-state';

const loading = ref(false);
const devices = ref<MallSfLogisticsApi.Device[]>([]);
const now = useNow();
const merchants = ref<{ id: number; name: string; storeName?: string }[]>([]);
const deviceScope = ref<'all' | 'merchant'>('all');
const merchantId = ref<number>();
const enrolling = ref(false);
const supportedPaperSpecs = ref<string[]>([]);
const paperSpec = ref<SfPaperSpecValue>();
const testingDeviceId = ref<number>();
let fetchingDevices = false;
const columns = [
  { title: '商家范围', key: 'merchant' },
  { title: '设备', dataIndex: 'deviceName' },
  { title: '打印机选择', key: 'printer' },
  { title: '状态', key: 'status' },
  { title: '最近连接', dataIndex: 'lastPollTime' },
  { title: '操作', key: 'action' },
];
async function load() {
  if (fetchingDevices) return;
  fetchingDevices = true;
  loading.value = true;
  try {
    const nextDevices = await getPrintDevices();
    devices.value = nextDevices.map((device) => ({
      ...device,
      deviceName: device.deviceName || String(device.id ?? ''),
    }));
  } finally {
    fetchingDevices = false;
    loading.value = false;
  }
}
async function loadMerchants() {
  merchants.value = await getSimpleMerchantList();
}
function getMerchantName(id?: null | number) {
  if (id === undefined || id === null) return '全部商家（当前租户）';
  const merchant = merchants.value.find((item) => item.id === id);
  return merchant?.storeName || merchant?.name || `商家 ${id}`;
}
async function loadMerchantConfig(id?: number) {
  supportedPaperSpecs.value = [];
  paperSpec.value = undefined;
  if (!id) return;
  const paperSpecs = await getMerchantSfSupportedPaperSpecs();
  if (id !== merchantId.value) return;
  supportedPaperSpecs.value = paperSpecs;
  paperSpec.value = SF_PAPER_SPEC_OPTIONS.find((spec) =>
    paperSpecs.includes(spec.value),
  )?.value;
}
function downloadConfig(configFile: string) {
  downloadFileFromBlobPart({
    fileName: 'printbridge-config.json',
    source: new Blob([configFile], { type: 'application/json;charset=utf-8' }),
  });
}
async function enroll() {
  if (
    (deviceScope.value === 'merchant' && !merchantId.value) ||
    enrolling.value
  )
    return;
  enrolling.value = true;
  try {
    const result = await enrollPrintDevice(
      deviceScope.value === 'merchant' ? merchantId.value : undefined,
    );
    if (!result.configFile) throw new Error('服务端未生成配置文件');
    downloadConfig(result.configFile);
    message.success(
      '已触发配置下载，请确认浏览器已保存文件，再在工作站 PrintBridge 中导入，密码留空',
    );
    await load();
  } finally {
    enrolling.value = false;
  }
}
async function testPrint(deviceId?: number, deviceMerchantId?: null | number) {
  if (
    !merchantId.value ||
    !deviceId ||
    (deviceMerchantId !== undefined &&
      deviceMerchantId !== null &&
      deviceMerchantId !== merchantId.value) ||
    !paperSpec.value
  ) {
    return;
  }
  testingDeviceId.value = deviceId;
  try {
    const paper = getSfPaperSpec(paperSpec.value);
    const task = await testPrintDevice(merchantId.value, deviceId, {
      paperHeightMm: paper.heightMm,
      paperWidthMm: paper.widthMm,
    });
    message.success(`测试打印任务 ${task.jobId} 已提交`);
  } finally {
    testingDeviceId.value = undefined;
  }
}
watch(merchantId, (id) => void loadMerchantConfig(id));
onMounted(() => {
  void load();
  void loadMerchants();
});
</script>

<template>
  <Page title="打印设备" auto-content-height>
    <Space class="mb-4" wrap>
      <Select
        v-model:value="deviceScope"
        class="w-40"
        :options="[
          { label: '全部商家', value: 'all' },
          { label: '指定商家', value: 'merchant' },
        ]"
      />
      <Select
        v-model:value="merchantId"
        class="w-72"
        :placeholder="
          deviceScope === 'merchant' ? '选择寄件商家' : '测试打印商家'
        "
        :options="
          merchants.map((merchant) => ({
            label: merchant.storeName || merchant.name,
            value: merchant.id,
          }))
        "
      />
      <Button
        type="primary"
        :loading="enrolling"
        :disabled="deviceScope === 'merchant' && !merchantId"
        @click="enroll"
      >
        平台下载配置并注册工作站
      </Button>
      <Select
        v-model:value="paperSpec"
        class="w-52"
        placeholder="测试面单规格"
        :disabled="!supportedPaperSpecs.length"
        :options="
          SF_PAPER_SPEC_OPTIONS.filter((spec) =>
            supportedPaperSpecs.includes(spec.value),
          )
        "
      />
      <Button :loading="loading" @click="load()">刷新</Button>
    </Space>
    <Alert
      class="mb-4"
      type="info"
      show-icon
      message="工作站由平台统一管理"
      description="选择全部商家后，工作站可打印当前租户内所有商家的物流订单。选择指定商家后，工作站仅处理该商家的订单。下载配置后在对应电脑的 PrintBridge 中导入，打印任务使用该电脑当前的系统默认打印机。"
    />
    <Table
      row-key="id"
      :data-source="devices"
      :columns="columns"
      :loading="loading"
      :scroll="{ x: 960 }"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'merchant'">
          {{ getMerchantName(record.merchantId) }}
        </template>
        <template v-else-if="column.dataIndex === 'lastPollTime'">
          {{ formatDateTime(record.lastPollTime) || '暂无连接记录' }}
        </template>
        <template v-else-if="column.key === 'printer'">
          PrintBridge 当前配置的默认打印机
        </template>
        <template v-else-if="column.key === 'status'">
          <Tag v-if="record.status !== 0">停用</Tag>
          <template
            v-else-if="
              getDeviceConnectionState(record, now.getTime()) === 'online'
            "
          >
            <Tag color="success">在线</Tag>
          </template>
          <Tag v-else color="error">离线</Tag>
        </template>
        <template v-else-if="column.key === 'action'">
          <Button
            size="small"
            :loading="testingDeviceId === record.id"
            :disabled="
              record.pending ||
              record.status !== 0 ||
              (record.merchantId !== null &&
                record.merchantId !== undefined &&
                record.merchantId !== merchantId) ||
              !merchantId ||
              !paperSpec
            "
            @click="testPrint(record.id, record.merchantId)"
          >
            测试打印
          </Button>
        </template>
      </template>
    </Table>
  </Page>
</template>
