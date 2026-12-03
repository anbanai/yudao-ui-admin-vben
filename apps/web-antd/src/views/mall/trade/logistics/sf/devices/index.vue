<script lang="ts" setup>
import type { SfPaperSpecValue } from '../paper-spec';

import type { MallSfLogisticsApi } from '#/api/mall/trade/logistics/sf';

import { onMounted, ref, watch } from 'vue';

import { Page } from '@vben/common-ui';
import { formatDateTime } from '@vben/utils';

import { Alert, Button, message, Select, Space, Table } from 'ant-design-vue';

import { getSimpleMerchantList } from '#/api/mall/product/merchant';
import {
  enrollPrintDevice,
  getMerchantSfConfig,
  getPrintDevices,
  testPrintDevice,
} from '#/api/mall/trade/logistics/sf';

import { getSfPaperSpec, SF_PAPER_SPEC_OPTIONS } from '../paper-spec';

const loading = ref(false);
const devices = ref<MallSfLogisticsApi.Device[]>([]);
const merchants = ref<{ id: number; name: string; storeName?: string }[]>([]);
const merchantId = ref<number>();
const enrolling = ref(false);
const supportedPaperSpecs = ref<string[]>([]);
const paperSpec = ref<SfPaperSpecValue>();
const testingDeviceId = ref<number>();
const columns = [
  { title: '商家编号', key: 'merchant' },
  { title: '设备名称', dataIndex: 'deviceName' },
  { title: '设备 ID', dataIndex: 'deviceCode' },
  { title: '打印机选择', key: 'printer' },
  { title: '状态', key: 'status' },
  { title: '最近连接', dataIndex: 'lastPollTime' },
  { title: '操作', key: 'action' },
];
async function load() {
  loading.value = true;
  try {
    devices.value = await getPrintDevices();
  } finally {
    loading.value = false;
  }
}
async function loadMerchants() {
  merchants.value = await getSimpleMerchantList();
}
async function loadMerchantConfig(id?: number) {
  supportedPaperSpecs.value = [];
  paperSpec.value = undefined;
  if (!id) return;
  const config = await getMerchantSfConfig(id);
  if (id !== merchantId.value) return;
  supportedPaperSpecs.value = config.supportedPaperSpecs ?? [];
  paperSpec.value = SF_PAPER_SPEC_OPTIONS.find((spec) =>
    config.supportedPaperSpecs?.includes(spec.value),
  )?.value;
}
function downloadConfig(configFile: string) {
  const url = URL.createObjectURL(
    new Blob([configFile], { type: 'application/json;charset=utf-8' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'printbridge-config.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
async function enroll() {
  if (!merchantId.value || enrolling.value) return;
  enrolling.value = true;
  try {
    const result = await enrollPrintDevice(merchantId.value);
    if (!result.configFile) throw new Error('服务端未生成配置文件');
    downloadConfig(result.configFile);
    message.success(
      '配置已下载，请在对应工作站的 PrintBridge 中导入，密码留空',
    );
    await load();
  } finally {
    enrolling.value = false;
  }
}
async function testPrint(deviceId?: number, deviceMerchantId?: number) {
  if (
    !merchantId.value ||
    !deviceId ||
    deviceMerchantId !== merchantId.value ||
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
        v-model:value="merchantId"
        class="w-72"
        placeholder="选择寄件商家"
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
        :disabled="!merchantId"
        @click="enroll"
      >
        下载并注册工作站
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
      <Button :loading="loading" @click="load">刷新</Button>
    </Space>
    <Alert
      class="mb-4"
      type="info"
      show-icon
      message="工作站由平台统一注册"
      description="选择寄件商家后下载配置文件，在对应电脑的 PrintBridge 中导入。打印任务会使用工作站当前系统默认打印机，换机时重新注册即可。"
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
        <template v-else-if="column.key === 'action'">
          <Button
            size="small"
            :loading="testingDeviceId === record.id"
            :disabled="
              record.pending ||
              record.status !== 0 ||
              record.merchantId !== merchantId ||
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
