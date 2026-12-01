<script setup lang="ts">
import type { Batch } from '#/api/mall/product/youzan-import';

import { computed, onActivated, ref, watch } from 'vue';
import { useRouter } from 'vue-router';

import { useAccess } from '@vben/access';
import { Page } from '@vben/common-ui';
import { downloadFileFromBlobPart } from '@vben/utils';

import {
  Alert,
  Button,
  Card,
  Input,
  Modal,
  Space,
  Table,
} from 'ant-design-vue';

import {
  confirmBatch,
  listPendingProductBatches,
  preview,
  result,
  template,
} from '#/api/mall/product/youzan-import';
import ImportUploadCard from '#/components/youzan-import/import-upload-card.vue';
import PendingBatches from '#/components/youzan-import/pending-batches.vue';

import MigrationPanel from './migration-panel.vue';

const router = useRouter();
const { hasAccessByCodes } = useAccess();
const canImport = computed(() => hasAccessByCodes(['product:youzan:import']));
const canCreateProduct = computed(() =>
  hasAccessByCodes(['product:spu:create']),
);
const batchId = ref('');
const file = ref<File>();
const batch = ref<Batch>();
const busy = ref(false);
const migrationStarted = ref(false);
const migrationBusy = ref(false);
const historyOpen = ref(false);
const labels: Record<string, string> = {
  PENDING: '待补资料',
  ERROR: '错误',
  CONFLICT: '冲突，跳过',
  DUPLICATE: '重复，跳过',
  DIFFERENCE: '有差异，保留商城数据',
};
const boundLabel = computed(() =>
  batch.value?.merchantId ? '已绑定' : '已创建商品',
);
const rows = computed(() =>
  (batch.value?.lines ?? []).map(({ action, row, before, bindingState }) => ({
    number: row.number,
    key: row.item?.key,
    name: row.item?.name,
    specification: row.item?.specification,
    bindingState,
    reason:
      bindingState === 'BOUND'
        ? boundLabel.value
        : (row.error ??
          (action === 'PENDING' && !row.item?.name
            ? '待补资料（缺商品名称）'
            : labels[action])),
    source:
      row.item &&
      `${row.item.cents === null ? '待补价格' : `${(row.item.cents / 100).toFixed(2)} 元`} / ${row.item.stock ?? '待补库存'}`,
    current:
      before &&
      `${before.price === null ? '无' : (before.price / 100).toFixed(2)} 元 / ${before.stock ?? '无'}`,
    hints: Object.entries(row.item?.hints ?? {})
      .map(([key, value]) => `${key}：${value}`)
      .join('；'),
  })),
);
const draftCount = computed(
  () =>
    batch.value?.lines.filter(({ action }) => action === 'PENDING').length ?? 0,
);
const hasMigrationErrors = computed(() =>
  batch.value?.lines.some(
    ({ action }) => action === 'ERROR' || action === 'CONFLICT',
  ),
);
const batchSummary = computed(() => {
  if (!batch.value) return '';
  const { confirmed, merchantId } = batch.value;
  if (!merchantId) {
    if (!draftCount.value) return '没有可导入的商品草稿';
    if (!confirmed) return '可保存商品草稿';
    return batch.value.lines.some(
      ({ bindingState }) => bindingState === 'UNBOUND',
    )
      ? '已导入，可编辑商品草稿'
      : '商品草稿已全部创建为商品';
  }
  return `商家 #${merchantId} · ${confirmed ? '已生成' : '可生成'} ${draftCount.value} 条规格草稿`;
});
const validBatchId = computed(() =>
  /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(batchId.value.trim()),
);

watch(
  () => batch.value?.batchId,
  () => {
    migrationStarted.value = false;
    migrationBusy.value = false;
  },
);

watch(file, () => {
  batch.value = undefined;
  batchId.value = '';
});

async function run(action: 'confirm' | 'preview' | 'refresh' | 'result') {
  if (busy.value || migrationBusy.value) return;
  busy.value = true;
  try {
    if (action === 'preview' && file.value) {
      batch.value = await preview(file.value);
    } else if (action === 'confirm' && batch.value && !batch.value.confirmed) {
      batch.value = await confirmBatch(batch.value.batchId);
    } else if (action === 'result' && validBatchId.value) {
      batch.value = await result(undefined, batchId.value.trim());
      historyOpen.value = false;
    } else if (action === 'refresh' && batch.value) {
      batch.value = await result(undefined, batch.value.batchId);
    }
    if (batch.value) batchId.value = batch.value.batchId;
  } finally {
    busy.value = false;
  }
}

async function openPending(id: string) {
  batchId.value = id;
  await run('result');
}

async function download() {
  downloadFileFromBlobPart({
    fileName: '有赞商品模板.xlsx',
    source: await template(),
  });
}

onActivated(() => {
  if (batch.value?.confirmed) void run('refresh');
});
</script>

<template>
  <Page
    title="有赞商品导入"
    description="保存草稿后可继续编辑。批量创建会在所选商家名下新增商品，初始状态为下架。核对后可在「商品列表 → 仓库中」手动上架。"
  >
    <template #extra>
      <Space wrap>
        <PendingBatches
          title="商品草稿批次"
          :busy="busy || migrationBusy"
          :load-page="listPendingProductBatches"
          @select="openPending"
        />
        <Button @click="download">下载模板</Button>
        <Button :disabled="busy || migrationBusy" @click="historyOpen = true">
          查询批次
        </Button>
      </Space>
    </template>

    <div class="flex flex-col gap-4">
      <ImportUploadCard
        :busy="busy || migrationBusy"
        :file="file"
        @file="file = $event"
        @preview="run('preview')"
      />
      <Alert
        v-if="
          batch &&
          !batch.merchantId &&
          canImport &&
          canCreateProduct &&
          hasMigrationErrors
        "
        type="warning"
        message="请修正表格中的错误或冲突行后重新上传，才能批量创建商品。"
        show-icon
      />
      <MigrationPanel
        v-else-if="batch && canImport && !batch.merchantId"
        :key="batch.batchId"
        :batch-id="batch.batchId"
        :can-create="canCreateProduct"
        :eligible="draftCount > 0"
        :disabled="busy"
        @state="
          (started, pending) => {
            migrationStarted = started;
            migrationBusy = pending;
          }
        "
        @edit="
          (product) =>
            router.push({
              name: 'ProductSpuAdd',
              query: { yzBatch: batch!.batchId, yzProduct: product },
            })
        "
      />
      <Card
        v-if="batch"
        :title="batch.confirmed || migrationStarted ? '批次结果' : '预览结果'"
      >
        <template v-if="!migrationStarted" #extra>
          <Button
            v-if="!batch.confirmed"
            type="default"
            :disabled="migrationBusy"
            :loading="busy"
            @click="run('confirm')"
          >
            保存草稿
          </Button>
          <Button v-else :loading="busy" @click="run('refresh')">
            刷新结果
          </Button>
        </template>
        <p class="mb-3">
          批次 {{ batch.batchId }} · {{ rows.length }} 个来源行 ·
          {{ migrationStarted ? '创建结果见上方进度' : batchSummary }}
        </p>
        <Table
          :data-source="rows"
          row-key="number"
          size="small"
          :scroll="{ x: 1050 }"
        >
          <Table.Column title="原行" data-index="number" />
          <Table.Column title="商品名称" data-index="name" />
          <Table.Column title="规格" data-index="specification" />
          <Table.Column title="来源价 / 库存" data-index="source" />
          <Table.Column title="当前价 / 库存" data-index="current" />
          <Table.Column title="映射参考" data-index="hints" />
          <Table.Column title="处理结果" data-index="reason" />
          <Table.Column
            v-if="
              !migrationStarted &&
              batch.confirmed &&
              canImport &&
              (!batch.merchantId || canCreateProduct)
            "
            title="操作"
          >
            <template #default="{ record }">
              <Button
                v-if="record.bindingState === 'UNBOUND' && record.key"
                @click="
                  router.push({
                    name: 'ProductSpuAdd',
                    query: {
                      yzBatch: batch.batchId,
                      yzProduct: record.key.product,
                      ...(batch.merchantId
                        ? { yzMerchant: batch.merchantId }
                        : {}),
                    },
                  })
                "
              >
                {{ batch.merchantId ? '补资料' : '编辑草稿' }}
              </Button>
            </template>
          </Table.Column>
        </Table>
        <details v-if="batch.unusedColumns.length" class="mt-3 text-sm">
          <summary>查看未导入的列</summary>
          <p class="mt-2">{{ batch.unusedColumns.join('、') }}</p>
        </details>
      </Card>
    </div>

    <Modal
      v-model:open="historyOpen"
      title="查询导入批次"
      ok-text="查询"
      cancel-text="取消"
      :confirm-loading="busy"
      :ok-button-props="{ disabled: !validBatchId }"
      @ok="run('result')"
    >
      <label for="product-youzan-batch">批次编号</label>
      <Input
        id="product-youzan-batch"
        v-model:value="batchId"
        class="mt-2"
        @press-enter="run('result')"
      />
    </Modal>
  </Page>
</template>
