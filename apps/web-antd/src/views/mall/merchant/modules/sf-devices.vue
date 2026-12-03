<script lang="ts" setup>
import type { SfPaperSpecValue } from '../../trade/logistics/sf/paper-spec';

import type { MallSfLogisticsApi } from '#/api/mall/trade/logistics/sf';

import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

import { IconifyIcon } from '@vben/icons';
import { formatDateTime } from '@vben/utils';

import {
  Alert,
  Button,
  Descriptions,
  Divider,
  message,
  Select,
  Space,
  Tag,
} from 'ant-design-vue';

import {
  enrollMerchantPrintDevice,
  getMerchantPrintDevices,
  testMerchantPrintDevice,
} from '#/api/merchant/workbench';

import {
  getDeviceConnectionState,
  getDeviceSetupState,
  isEnrollmentExpired,
} from '../../trade/logistics/sf/devices/setup-state';
import {
  getSfPaperSpec,
  SF_PAPER_SPEC_OPTIONS,
} from '../../trade/logistics/sf/paper-spec';

const props = defineProps<{ supportedPaperSpecs: string[] }>();
const devices = ref<MallSfLogisticsApi.Device[]>([]);
const enrolling = ref(false);
const loading = ref(false);
const selectedDeviceId = ref<number>();
const diagnosticPaperSpec = ref<SfPaperSpecValue | undefined>(
  SF_PAPER_SPEC_OPTIONS.find((spec) =>
    props.supportedPaperSpecs.includes(spec.value),
  )?.value,
);
const diagnosticStatus = ref('');
const testing = ref(false);
let refreshTimer: ReturnType<typeof setInterval> | undefined;

const managedDevices = computed(() =>
  devices.value.filter(
    (device) => device.status === 0 && (device.pending || device.lastPollTime),
  ),
);
const setupState = computed(() => getDeviceSetupState(managedDevices.value));
const pendingDevice = computed(() =>
  managedDevices.value.find((device) => device.pending),
);
const pendingExpired = computed(() =>
  pendingDevice.value ? isEnrollmentExpired(pendingDevice.value) : false,
);
const boundDevices = computed(() =>
  managedDevices.value.filter(
    (device) => !device.pending && device.lastPollTime && device.id,
  ),
);
const selectedDevice = computed(() =>
  boundDevices.value.find((device) => device.id === selectedDeviceId.value),
);
const selectedDeviceOnline = computed(
  () =>
    selectedDevice.value &&
    getDeviceConnectionState(selectedDevice.value) === 'online',
);

function selectCurrentDevice() {
  if (
    selectedDeviceId.value &&
    boundDevices.value.some((device) => device.id === selectedDeviceId.value)
  ) {
    return;
  }
  selectedDeviceId.value =
    boundDevices.value.find((device) => device.defaultFlag)?.id ??
    boundDevices.value[0]?.id;
}

async function load(silent = false) {
  if (!silent) loading.value = true;
  try {
    devices.value = await getMerchantPrintDevices();
    selectCurrentDevice();
  } finally {
    if (!silent) loading.value = false;
  }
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
  if (enrolling.value) return;
  enrolling.value = true;
  try {
    const result = await enrollMerchantPrintDevice();
    if (!result.configFile) throw new Error('服务端未生成配置文件');
    downloadConfig(result.configFile);
    message.success('配置已下载；请在 PrintBridge 中导入，密码留空');
    await load();
  } finally {
    enrolling.value = false;
  }
}

async function testPrint() {
  const device = selectedDevice.value;
  const paper = diagnosticPaperSpec.value;
  if (!device?.id || !paper || !props.supportedPaperSpecs.includes(paper))
    return;
  testing.value = true;
  diagnosticStatus.value = '';
  try {
    const paperSpec = getSfPaperSpec(paper);
    const task = await testMerchantPrintDevice(device.id, {
      paperHeightMm: paperSpec.heightMm,
      paperWidthMm: paperSpec.widthMm,
    });
    diagnosticStatus.value = `测试任务 ${task.jobId} 已提交至 ${device.deviceName}`;
    message.success('已提交至所选设备');
  } catch (error) {
    const detail = error instanceof Error ? error.message : '打印失败';
    diagnosticStatus.value = detail;
    message.error(detail);
  } finally {
    testing.value = false;
  }
}

onMounted(() => {
  void load();
  refreshTimer = setInterval(
    () => void load(true).catch(() => undefined),
    10_000,
  );
});
onBeforeUnmount(() => {
  if (refreshTimer) clearInterval(refreshTimer);
});
</script>

<template>
  <div>
    <Alert
      :type="setupState.type"
      show-icon
      :message="setupState.title"
      :description="setupState.description"
      class="mb-5"
    />

    <Alert
      v-if="pendingDevice"
      type="info"
      show-icon
      message="在 PrintBridge 点击“导入配置”，密码留空；导入成功后请删除下载文件。"
      class="mb-4"
    />

    <section class="flex flex-wrap items-center gap-3">
      <Button
        v-if="!pendingDevice || pendingExpired"
        type="primary"
        :loading="enrolling"
        @click="enroll"
      >
        <template #icon>
          <IconifyIcon icon="lucide:download" />
        </template>
        {{
          pendingExpired
            ? '重新下载配置'
            : boundDevices.length
              ? '绑定新设备'
              : '下载 PrintBridge 配置'
        }}
      </Button>
      <Button :loading="loading" @click="load()">
        <template #icon>
          <IconifyIcon icon="lucide:refresh-cw" />
        </template>
        刷新状态
      </Button>
      <Tag v-if="pendingDevice" color="gold">等待首次连接</Tag>
    </section>

    <template v-if="selectedDevice">
      <Divider />

      <section class="max-w-5xl">
        <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 class="m-0 text-base font-medium">打印工作站</h3>
          <Select
            v-if="boundDevices.length > 1"
            v-model:value="selectedDeviceId"
            class="w-64"
            :options="
              boundDevices.map((device) => ({
                label: device.deviceCode
                  ? `${device.deviceName} (${device.deviceCode})`
                  : device.deviceName,
                value: device.id,
              }))
            "
          />
        </div>

        <Descriptions bordered size="small" :column="{ xs: 1, sm: 2 }">
          <Descriptions.Item label="派发工作站">
            <Tag v-if="selectedDevice.defaultFlag" color="green">
              默认工作站
            </Tag>
            <span v-else>可用工作站</span>
          </Descriptions.Item>
          <Descriptions.Item label="设备">
            {{ selectedDevice.deviceName }}
          </Descriptions.Item>
          <Descriptions.Item label="设备 ID">
            {{ selectedDevice.deviceCode }}
          </Descriptions.Item>
          <Descriptions.Item label="连接状态">
            <Tag :color="selectedDeviceOnline ? 'green' : 'default'">
              {{ selectedDeviceOnline ? '在线' : '离线' }}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label="打印机">
            使用 PrintBridge 当前配置的默认打印机
          </Descriptions.Item>
          <Descriptions.Item label="最近连接">
            {{ formatDateTime(selectedDevice.lastPollTime) || '暂无连接记录' }}
          </Descriptions.Item>
        </Descriptions>
      </section>

      <Divider />

      <section class="max-w-5xl">
        <h3 class="mb-4 text-base font-medium">测试打印</h3>
        <div class="flex flex-wrap items-center gap-3">
          <Select
            v-model:value="diagnosticPaperSpec"
            class="w-72"
            :options="
              SF_PAPER_SPEC_OPTIONS.filter((spec) =>
                supportedPaperSpecs.includes(spec.value),
              )
            "
          />
          <Button
            :disabled="
              !diagnosticPaperSpec ||
              !supportedPaperSpecs.includes(diagnosticPaperSpec)
            "
            :loading="testing"
            @click="testPrint"
          >
            <template #icon>
              <IconifyIcon icon="lucide:printer" />
            </template>
            测试打印
          </Button>
        </div>
        <Space v-if="diagnosticStatus" class="mt-3" wrap>
          <span class="text-sm text-gray-500">{{ diagnosticStatus }}</span>
        </Space>
      </section>
    </template>
  </div>
</template>
