<script setup lang="ts">
import { ref, watch } from 'vue';

import { Button, Select } from 'ant-design-vue';

import { getSimpleTemplateList } from '#/api/mall/trade/delivery/expressTemplate';

const props = defineProps<{
  disabled?: boolean;
  merchantId?: number | string;
  value?: number;
}>();
const emit = defineEmits<{
  change: [id?: number];
  'update:value': [id?: number];
}>();
const options = ref<{ label: string; value: number }[]>([]);
const loading = ref(false);
const error = ref(false);
let version = 0;

async function load() {
  const request = ++version;
  options.value = [];
  error.value = false;
  loading.value = !!props.merchantId;
  if (!props.merchantId) return;
  try {
    const rows = await getSimpleTemplateList(props.merchantId);
    if (request === version)
      options.value = rows.map(({ name, senderCity, id }) => ({
        value: id,
        label: senderCity ? `${name} · ${senderCity}` : name,
      }));
  } catch {
    if (request === version) error.value = true;
  } finally {
    if (request === version) loading.value = false;
  }
}
function change(value: unknown) {
  if (typeof value !== 'number' && value !== undefined) return;
  emit('update:value', value);
  emit('change', value);
}
watch(() => props.merchantId, load, { immediate: true });
</script>

<template>
  <div class="w-full">
    <Select
      class="w-full"
      aria-label="运费模板"
      :value="value"
      :options="options"
      :loading="loading"
      :disabled="disabled || !merchantId || loading || error"
      show-search
      option-filter-prop="label"
      :placeholder="merchantId ? '请选择本商家的运费模板' : '请先选择所属商家'"
      @update:value="change"
    />
    <Button v-if="error" type="link" size="small" @click="load">
      重新加载运费模板
    </Button>
  </div>
</template>
