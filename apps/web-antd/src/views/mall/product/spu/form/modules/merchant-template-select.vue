<script setup lang="ts">
import type { MallDeliveryExpressTemplateApi } from '#/api/mall/trade/delivery/expressTemplate';

import { computed, ref, watch } from 'vue';

import { Button, Select } from 'ant-design-vue';

import { getSimpleTemplateList } from '#/api/mall/trade/delivery/expressTemplate';
import { merchantChargeModes } from '#/views/mall/trade/delivery/expressTemplate/charge-modes';

const props = defineProps<{
  disabled?: boolean;
  merchantId?: number | string;
  savedTemplate?: MallDeliveryExpressTemplateApi.TemplateSummary | null;
  value?: number;
}>();
const emit = defineEmits<{
  change: [id?: number];
  'update:value': [id?: number];
}>();
const options = ref<{ label: string; value: number }[]>([]);
const loading = ref(false);
const refreshing = ref(false);
const error = ref(false);
let version = 0;

function templateLabel(
  template: MallDeliveryExpressTemplateApi.TemplateSummary,
) {
  const mode = merchantChargeModes.find(
    ({ value }) => value === template.chargeMode,
  );
  return [
    template.name || '未命名模板',
    template.senderCity ? `${template.senderCity}发货` : '发货地未设置',
    mode ? `${mode.label}计费` : '计费方式未设置',
  ].join(' · ');
}

async function load(resetOptions = true) {
  const request = ++version;
  if (resetOptions) options.value = [];
  error.value = false;
  refreshing.value = !resetOptions;
  loading.value = !!props.merchantId;
  if (!props.merchantId) return;
  try {
    const rows = await getSimpleTemplateList(props.merchantId);
    if (request === version)
      options.value = rows.map((row) => ({
        value: row.id,
        label: templateLabel(row),
      }));
  } catch {
    if (request === version) error.value = true;
  } finally {
    if (request === version) {
      loading.value = false;
      refreshing.value = false;
    }
  }
}
watch(
  () => props.merchantId,
  () => load(),
  { immediate: true },
);

function handleDropdownVisibleChange(open: boolean) {
  if (open) void load(false);
}

const selected = computed(() =>
  options.value.find((option) => String(option.value) === String(props.value)),
);
const displayOptions = computed(() => {
  if (props.value === undefined || props.value === null || selected.value)
    return options.value;
  const saved = props.savedTemplate;
  let label = loading.value ? '正在读取模板信息…' : '原模板信息无法获取';
  if (saved && String(saved.id) === String(props.value))
    label = templateLabel(saved);
  if (props.merchantId && !error.value && !loading.value)
    label += '（当前不可用）';
  return [{ value: props.value, label, disabled: true }, ...options.value];
});

function change(value: unknown) {
  const option = options.value.find((item) => item.value === value);
  if (!option && value !== undefined) return;
  emit('update:value', option?.value);
  emit('change', option?.value);
}
</script>

<template>
  <div class="w-full">
    <Select
      class="w-full"
      aria-label="运费模板"
      :value="selected?.value ?? value"
      :options="displayOptions"
      :loading="loading"
      :disabled="disabled || !merchantId || (loading && !refreshing) || error"
      show-search
      option-filter-prop="label"
      :placeholder="merchantId ? '请选择本商家的运费模板' : '请先选择所属商家'"
      @update:value="change"
      @dropdown-visible-change="handleDropdownVisibleChange"
    />
    <Button v-if="error" type="link" size="small" @click="load()">
      重新加载运费模板
    </Button>
    <div
      v-else-if="merchantId && !loading && !options.length"
      class="text-muted-foreground mt-1 text-sm"
    >
      该商家暂无可选运费模板，请在「快递发货 →
      运费模版」中检查模板和寄件月结卡。
    </div>
    <div
      v-else-if="!merchantId && value !== undefined && value !== null"
      class="text-muted-foreground mt-1 text-sm"
    >
      请先在「基础设置」中选择所属商家。
    </div>
  </div>
</template>
