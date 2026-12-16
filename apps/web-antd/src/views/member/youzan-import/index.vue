<script lang="ts" setup>
import type {
  YouzanCustomerImportPreview,
  YouzanCustomerImportResult,
} from '#/api/member/youzan-import';

import { computed, ref, watch } from 'vue';

import { useAccess } from '@vben/access';
import { Page } from '@vben/common-ui';
import { downloadFileFromBlobPart, formatDateTime } from '@vben/utils';

import {
  Alert,
  Button,
  Card,
  Checkbox,
  Input,
  Modal,
  Result,
  Space,
  Table,
} from 'ant-design-vue';

import {
  confirmYouzanCustomerImport,
  downloadYouzanCustomerImportTemplate,
  getYouzanCustomerImportResult,
  previewYouzanCustomerImport,
} from '#/api/member/youzan-import';
import ImportUploadCard from '#/components/youzan-import/import-upload-card.vue';

import ValidationSkips from './validation-skips.vue';

const { hasAccessByCodes } = useAccess();
const canImport = hasAccessByCodes(['member:youzan-import:import']);
const canQuery = hasAccessByCodes(['member:youzan-import:query']);
const file = ref<File>();
const preview = ref<YouzanCustomerImportPreview>();
const result = ref<YouzanCustomerImportResult>();
const loading = ref(false);
const historyOpen = ref(false);
const batchNumber = ref('');
const updatePoints = ref(true);
const updateLevel = ref(true);
const resultTitle = computed(() => {
  if (result.value?.status === 4) return '历史批次处理失败';
  if (result.value?.status === 3) return '历史批次等待系统处理';
  if (result.value?.status === 2) return '预览已过期';
  if (result.value?.status !== 1) return '批次尚未确认';
  return result.value.importedRows
    ? '导入批次处理完成'
    : '批次已确认，无新增会员资产';
});

const columns = [
  { title: '源行号', dataIndex: 'rowNumber', width: 100 },
  { title: '手机号（脱敏）', dataIndex: 'maskedMobile', width: 160 },
  {
    title: '客户积分',
    dataIndex: 'legacyPoints',
    width: 100,
    customRender: ({ text }: { text?: null | number }) => text ?? '—',
  },
  {
    title: '会员等级',
    dataIndex: 'levelName',
    width: 140,
    customRender: ({ text }: { text?: null | string }) => text ?? '—',
  },
  { title: '处理结果', dataIndex: 'outcome' },
];

watch(file, () => {
  preview.value = undefined;
  result.value = undefined;
});

watch([updatePoints, updateLevel], () => {
  preview.value = undefined;
});

async function download() {
  downloadFileFromBlobPart({
    fileName: '有赞客户积分模板.csv',
    source: await downloadYouzanCustomerImportTemplate(),
  });
}

async function lookup(id: string) {
  id = id.trim();
  if (loading.value || !/^\d{1,19}$/.test(id)) return;
  loading.value = true;
  try {
    result.value = await getYouzanCustomerImportResult(id);
    batchNumber.value = id;
    preview.value = undefined;
    historyOpen.value = false;
  } finally {
    loading.value = false;
  }
}

async function handlePreview() {
  if (loading.value || !file.value) return;
  preview.value = undefined;
  loading.value = true;
  try {
    preview.value = await previewYouzanCustomerImport(
      file.value,
      updatePoints.value,
      updateLevel.value,
    );
    result.value = undefined;
    batchNumber.value = String(preview.value.batchId);
  } finally {
    loading.value = false;
  }
}

async function retryMigration() {
  if (!canImport || loading.value || result.value?.status !== 4) return;
  loading.value = true;
  try {
    result.value = await confirmYouzanCustomerImport(result.value.batchId);
  } finally {
    loading.value = false;
  }
}

function handleConfirm() {
  if (!preview.value || loading.value) return;
  const batchId = preview.value.batchId;
  const { updatePoints: batchUpdatesPoints, updateLevel: batchUpdatesLevel } =
    preview.value;
  Modal.confirm({
    title: '确认会员导入批次？',
    content: `本批将${batchUpdatesPoints ? '累加积分增量' : ''}${batchUpdatesPoints && batchUpdatesLevel ? '并' : ''}${batchUpdatesLevel ? '按等级取高更新等级' : ''}。系统按手机号匹配现有会员，匹配到的会员自动到账；未匹配到的资产保存待用户验证手机号后领取。积分不是覆盖余额，也不能上传来源总余额。`,
    okText: '确认导入',
    cancelText: '返回预览',
    onOk: async () => {
      if (loading.value || preview.value?.batchId !== batchId) return;
      loading.value = true;
      try {
        result.value = await confirmYouzanCustomerImport(batchId);
        preview.value = undefined;
      } finally {
        loading.value = false;
      }
    },
  });
}
</script>

<template>
  <Page
    title="有赞客户积分导入"
    description="上传有赞客户 CSV。确认后按手机号匹配会员，匹配到的会员自动到账；未匹配到的资产留待用户验证手机号后领取。积分按本批增量累加，等级只升不降。"
  >
    <template #extra>
      <Space v-if="canQuery || canImport" wrap>
        <Button v-if="canQuery" @click="download">下载模板</Button>
        <Button :disabled="loading" @click="historyOpen = true">
          查询批次
        </Button>
      </Space>
    </template>

    <div class="flex flex-col gap-4">
      <Card v-if="canImport" title="导入内容">
        <Space direction="vertical">
          <Checkbox v-model:checked="updatePoints" :disabled="loading">
            导入积分增量（累加，不覆盖会员现有积分）
          </Checkbox>
          <Checkbox v-model:checked="updateLevel" :disabled="loading">
            导入等级（只升不降）
          </Checkbox>
        </Space>
        <Alert
          class="mt-3"
          type="warning"
          show-icon
          message="积分列必须是本批新增增量，不是有赞当前积分余额；0 分不入账。"
        />
      </Card>
      <ImportUploadCard
        v-if="canImport"
        file-type="csv"
        :max-size-m-b="50"
        :busy="loading || (!updatePoints && !updateLevel)"
        :file="file"
        @file="file = $event"
        @preview="handlePreview"
      />
      <Alert
        v-else
        type="info"
        message="当前账号缺少会员导入权限。"
        show-icon
      />

      <Card v-if="preview" title="预览结果">
        <template #extra>
          <Button type="primary" :loading="loading" @click="handleConfirm">
            确认导入
          </Button>
        </template>
        <p class="mb-3">
          通过校验 {{ preview.validCount }} 行 · 跳过
          {{ preview.invalidCount }} 行 · 本批操作：{{
            preview.updatePoints ? '积分累加 ' : ''
          }}{{ preview.updateLevel ? '等级取高 ' : '' }}· 批次
          {{ preview.batchId }} · {{ formatDateTime(preview.expiresAt) }} 到期
        </p>
        <ValidationSkips
          :invalid-count="preview.invalidCount"
          :rows="preview.rows"
          :total-rows="preview.validCount + preview.invalidCount"
        />
        <Table
          :columns="columns"
          :scroll="{ x: 650 }"
          :data-source="preview.rows"
          :pagination="{ pageSize: 20 }"
          row-key="rowNumber"
          size="small"
        />
      </Card>

      <Card v-if="result" title="批次结果">
        <template v-if="result.status === 4 && canImport" #extra>
          <Button :loading="loading" @click="retryMigration">重试处理</Button>
        </template>
        <Result
          :status="
            result.status === 4
              ? 'error'
              : result.status === 1
                ? 'success'
                : 'info'
          "
          :title="resultTitle"
          :sub-title="
            result.status === 4
              ? `批次 ${result.batchId} · 原始数据已保留，请管理员检查导入密钥及数据库后重试。`
              : result.status === 1
                ? `批次 ${result.batchId} · 新增 ${result.importedRows ?? 0} 行 · 确认时跳过 ${result.skippedRows ?? 0} 行（其中来源数据变化 ${result.changedRows ?? 0} 行）`
                : `批次 ${result.batchId} · 通过校验 ${result.validRows} 行`
          "
        />
        <ValidationSkips
          :invalid-count="result.invalidRows"
          :rows="result.rows"
          :total-rows="result.totalRows"
        />
        <Table
          :columns="columns"
          :scroll="{ x: 650 }"
          :data-source="result.rows"
          :pagination="{ pageSize: 20 }"
          row-key="rowNumber"
          size="small"
        />
      </Card>
    </div>

    <Modal
      v-if="canQuery || canImport"
      v-model:open="historyOpen"
      title="查询导入批次"
      ok-text="查询"
      cancel-text="取消"
      :confirm-loading="loading"
      :ok-button-props="{ disabled: !/^\d{1,19}$/.test(batchNumber.trim()) }"
      @ok="lookup(batchNumber)"
    >
      <label for="member-youzan-batch">批次编号</label>
      <Input
        id="member-youzan-batch"
        v-model:value="batchNumber"
        class="mt-2"
        @press-enter="lookup(batchNumber)"
      />
    </Modal>
  </Page>
</template>
