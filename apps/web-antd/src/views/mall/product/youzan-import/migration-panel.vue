<script setup lang="ts">
import type {
  MigrationItem,
  MigrationOptions,
  MigrationPreview,
  MigrationProgress,
} from '#/api/mall/product/youzan-import';

import {
  computed,
  onActivated,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  ref,
} from 'vue';

import {
  Alert,
  Button,
  Card,
  Progress,
  Space,
  Spin,
  Table,
  Tag,
} from 'ant-design-vue';

import {
  getMigrationPreview,
  getMigrationProgress,
  retryMigrationItem,
  startMigration,
} from '#/api/mall/product/youzan-import';

import MigrationOptionsForm from './migration-options.vue';

const props = defineProps<{
  batchId: string;
  canCreate: boolean;
  disabled: boolean;
  eligible: boolean;
}>();
const emit = defineEmits<{
  edit: [product: string];
  state: [started: boolean, busy: boolean];
}>();
const preview = ref<MigrationPreview>();
const progress = ref<MigrationProgress>();
const busy = ref(false);
const error = ref('');
let mounted = false;
let active = true;
let timer: ReturnType<typeof setTimeout> | undefined;
const refreshing = ref(false);

const counts = computed(() => {
  const result = { QUEUED: 0, RUNNING: 0, DRAFT: 0, DONE: 0 };
  for (const item of progress.value?.items ?? []) result[item.status]++;
  return result;
});
const labels = {
  DONE: '已创建',
  DRAFT: '待人工处理',
  QUEUED: '排队中',
  RUNNING: '创建中',
};
const colors = {
  DONE: 'green',
  DRAFT: 'orange',
  QUEUED: 'default',
  RUNNING: 'blue',
};

function schedule() {
  clearTimeout(timer);
  if (
    active &&
    progress.value?.started &&
    (counts.value.QUEUED || counts.value.RUNNING)
  )
    timer = setTimeout(refresh, 2500);
}

async function refresh() {
  if (busy.value || refreshing.value || !active) return;
  refreshing.value = true;
  clearTimeout(timer);
  try {
    const status = await getMigrationProgress(props.batchId);
    if (!mounted) return;
    progress.value = status;
    emit('state', status.started, false);
    if (!status.started && props.canCreate && !preview.value)
      preview.value = await getMigrationPreview(props.batchId);
    error.value = '';
  } catch {
    if (!busy.value) error.value = '批量创建数据加载失败，请刷新重试。';
  } finally {
    refreshing.value = false;
    schedule();
  }
}

async function submit(options?: MigrationOptions, item?: MigrationItem) {
  if (refreshing.value || busy.value || props.disabled || !props.canCreate)
    return;
  clearTimeout(timer);
  busy.value = true;
  emit('state', !!progress.value?.started, true);
  try {
    if (options) progress.value = await startMigration(props.batchId, options);
    else if (item?.status === 'DRAFT')
      progress.value = await retryMigrationItem(props.batchId, item.product);
    error.value = '';
  } catch {
    error.value = '批量处理请求失败，请刷新进度后重试。';
  } finally {
    busy.value = false;
    if (mounted) emit('state', !!progress.value?.started, false);
    schedule();
  }
}

onMounted(() => {
  mounted = true;
  void refresh();
});
onActivated(() => {
  if (!active) {
    active = true;
    void refresh();
  }
});
onDeactivated(() => {
  active = false;
  clearTimeout(timer);
});
onBeforeUnmount(() => {
  mounted = false;
  active = false;
  clearTimeout(timer);
});
</script>

<template>
  <Card
    v-if="canCreate || progress?.started || error"
    :title="progress?.started ? '批量创建进度' : '批量创建为下架商品'"
  >
    <template #extra>
      <Button
        v-if="progress?.started || error"
        :loading="refreshing"
        :disabled="busy || disabled"
        @click="refresh"
      >
        刷新进度
      </Button>
    </template>
    <Alert v-if="error" class="mb-3" type="error" :message="error" show-icon />
    <template v-if="progress?.started">
      <p class="mb-2">
        {{
          (progress.merchantIds?.length ?? (progress.merchantId ? 1 : 0)) > 1
            ? `共 ${progress.merchantIds.length} 个商家`
            : `商家 #${progress.merchantId}`
        }}
        · 共 {{ progress.items.length }} 件 · 已创建 {{ counts.DONE }} 件 ·
        待人工处理 {{ counts.DRAFT }} 件 · 创建中 {{ counts.RUNNING }} 件 · 排队
        {{ counts.QUEUED }} 件
      </p>
      <Progress
        v-if="progress.items.length"
        :percent="
          Math.round(
            (100 * (counts.DONE + counts.DRAFT)) / progress.items.length,
          )
        "
      />
      <Table
        :data-source="progress.items"
        row-key="product"
        size="small"
        :scroll="{ x: 720 }"
      >
        <Table.Column title="来源商品" data-index="product" />
        <Table.Column title="商品名称" data-index="name" />
        <Table.Column title="目标商家">
          <template #default="{ record }">
            {{ record.merchantId || '—' }}
          </template>
        </Table.Column>
        <Table.Column title="品牌">
          <template #default="{ record }">{{ record.brandId ?? '—' }}</template>
        </Table.Column>
        <Table.Column title="已转存图片数" data-index="imageCount" />
        <Table.Column title="状态">
          <template #default="{ record }">
            <Tag :color="colors[record.status as keyof typeof colors]">
              {{ labels[record.status as keyof typeof labels] }}
            </Tag>
          </template>
        </Table.Column>
        <Table.Column title="处理说明">
          <template #default="{ record }">
            {{
              record.issues.length
                ? `${record.issues.length} 项：${record.issues.join('；')}`
                : record.spuId
                  ? `商品 #${record.spuId}`
                  : '—'
            }}
          </template>
        </Table.Column>
        <Table.Column title="操作">
          <template #default="{ record }">
            <Space v-if="record.status === 'DRAFT'">
              <Button
                size="small"
                :disabled="busy || disabled"
                @click="emit('edit', record.product)"
              >
                编辑草稿
              </Button>
              <Button
                v-if="canCreate"
                size="small"
                :disabled="busy || disabled || refreshing"
                @click="submit(undefined, record as MigrationItem)"
              >
                重新处理
              </Button>
            </Space>
          </template>
        </Table.Column>
      </Table>
    </template>
    <MigrationOptionsForm
      v-else-if="preview && canCreate"
      :preview="preview"
      :busy="busy || disabled || refreshing"
      :eligible="eligible"
      @start="submit"
    />
    <Spin v-else-if="!error" />
  </Card>
</template>
