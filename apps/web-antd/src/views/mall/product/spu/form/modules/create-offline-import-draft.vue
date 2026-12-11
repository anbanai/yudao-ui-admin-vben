<script setup lang="ts">
import { onMounted, ref } from 'vue';

import { Alert, Button, Form, FormItem, Modal, Select } from 'ant-design-vue';

import { getSimpleBrandList } from '#/api/mall/product/brand';
import {
  getAuthorizedYouzanProductMerchants,
  getMigrationProgress,
} from '#/api/mall/product/youzan-import';

import MerchantTemplateSelect from './merchant-template-select.vue';

const props = defineProps<{
  batchId: string;
  busy: boolean;
  product: string;
  requiresTemplate?: boolean;
}>();
const emit = defineEmits<{
  close: [];
  create: [merchant: string, brand: number, deliveryTemplateId?: number];
}>();
const merchant = ref<string>();
const brand = ref<number>();
const template = ref<number>();
const lockedMerchant = ref<string>();
const defaultBrand = ref<number>();
const lockedBrand = ref(false);
const merchants = ref<{ label: string; value: string }[]>([]);
const brands = ref<{ label: string; value: number }[]>([]);
const loading = ref(false);
const error = ref('');
let request = 0;

async function loadMerchants() {
  loading.value = true;
  error.value = '';
  try {
    const [available, progress] = await Promise.all([
      getAuthorizedYouzanProductMerchants(),
      getMigrationProgress(props.batchId),
    ]);
    merchants.value = available.map(({ id, name }) => ({
      label: `${name}（#${id}）`,
      value: id,
    }));
    if (progress.started) {
      const task = progress.items.find(
        (item) => item.product === props.product,
      );
      const assignedMerchant = task?.merchantId ?? progress.merchantId;
      if (!assignedMerchant) {
        error.value = '该商品缺少迁移商家配置';
        merchants.value = [];
        return;
      }
      lockedMerchant.value = assignedMerchant;
      defaultBrand.value = task?.brandId ?? progress.options?.brandId;
      lockedBrand.value = !!progress.options?.products?.[props.product];
      if (available.some(({ id }) => id === lockedMerchant.value)) {
        await chooseMerchant(assignedMerchant);
      } else {
        error.value = '当前账号无法操作该批次绑定的商家';
      }
    }
  } catch {
    error.value = '商家列表加载失败';
  } finally {
    loading.value = false;
  }
}

async function chooseMerchant(id: string) {
  const current = ++request;
  merchant.value = id;
  template.value = undefined;
  brand.value = undefined;
  brands.value = [];
  error.value = '';
  loading.value = true;
  try {
    const available = await getSimpleBrandList({ merchantId: id });
    if (current === request) {
      brands.value = available.flatMap(({ id, name }) =>
        id === null || id === undefined ? [] : [{ label: name, value: id }],
      );
      if (brands.value.some((option) => option.value === defaultBrand.value))
        brand.value = defaultBrand.value;
      else if (lockedBrand.value) error.value = '该商品绑定的品牌已不可用';
    }
  } catch {
    if (current === request) error.value = '品牌列表加载失败';
  } finally {
    if (current === request) loading.value = false;
  }
}

onMounted(loadMerchants);
</script>

<template>
  <Modal
    open
    title="建为下架商品"
    ok-text="确认创建"
    cancel-text="取消"
    :confirm-loading="busy"
    :closable="!busy"
    :mask-closable="!busy"
    :ok-button-props="{
      disabled:
        busy ||
        loading ||
        !!error ||
        !merchant ||
        !brand ||
        (requiresTemplate && !template),
    }"
    @cancel="!busy && emit('close')"
    @ok="
      !busy && merchant && brand && emit('create', merchant, brand, template)
    "
  >
    <Form layout="vertical">
      <FormItem label="所属商家" html-for="offline-youzan-merchant" required>
        <Select
          id="offline-youzan-merchant"
          :value="merchant"
          :options="merchants"
          :disabled="busy || !!lockedMerchant"
          :loading="loading && !merchant"
          placeholder="请选择商家"
          show-search
          option-filter-prop="label"
          @update:value="typeof $event === 'string' && chooseMerchant($event)"
        />
      </FormItem>
      <FormItem label="商品品牌" html-for="offline-youzan-brand" required>
        <Select
          id="offline-youzan-brand"
          v-model:value="brand"
          :options="brands"
          :disabled="!merchant || busy || loading || lockedBrand"
          :loading="loading && !!merchant"
          placeholder="请选择该商家的品牌"
          show-search
          option-filter-prop="label"
        />
      </FormItem>
      <FormItem v-if="requiresTemplate" label="运费模板" required>
        <MerchantTemplateSelect
          v-model:value="template"
          :merchant-id="merchant"
          :disabled="busy"
        />
      </FormItem>
      <Alert v-if="error" type="error" :message="error" show-icon>
        <template #action>
          <Button
            size="small"
            @click="merchant ? chooseMerchant(merchant) : loadMerchants()"
          >
            重试
          </Button>
        </template>
      </Alert>
      <Alert
        v-else-if="!loading && !merchants.length"
        type="info"
        message="当前账号没有可选商家"
        show-icon
      />
      <Alert
        v-else-if="merchant && !loading && !brands.length"
        type="info"
        message="该商家暂无可用品牌"
        show-icon
      />
    </Form>
  </Modal>
</template>
