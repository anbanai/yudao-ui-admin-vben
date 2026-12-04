<script setup lang="ts">
import type { TableProps } from 'ant-design-vue';

import type {
  MigrationOptions,
  MigrationPreview,
} from '#/api/mall/product/youzan-import';

import { computed, onMounted, reactive, ref, watch } from 'vue';

import { DeliveryTypeEnum } from '@vben/constants';

import {
  Button,
  CheckboxGroup,
  Form,
  FormItem,
  Select,
  Table,
} from 'ant-design-vue';

import { getSimpleBrandList } from '#/api/mall/product/brand';
import { getAuthorizedYouzanProductMerchants } from '#/api/mall/product/youzan-import';
import { getSimpleTemplateList } from '#/api/mall/trade/delivery/expressTemplate';

const props = defineProps<{
  busy: boolean;
  eligible: boolean;
  preview: MigrationPreview;
}>();
const emit = defineEmits<{ start: [options: MigrationOptions] }>();

type Assignment = { brandId?: number; merchantId?: string };
type MerchantDelivery = {
  deliveryTemplateId?: number;
  deliveryTypes: number[];
};

const assignments = reactive<Record<string, Assignment>>({});
const bulkAssignment = reactive<Assignment>({});
const selectedProducts = ref<string[]>([]);
const merchantSettings = reactive<Record<string, MerchantDelivery>>({});
const merchants = reactive<{ id: string; name: string }[]>([]);
const brandsByMerchant = reactive<
  Record<string, { label: string; value: number }[]>
>({});
const brandErrors = reactive<Record<string, boolean>>({});
const brandsLoading = reactive<Record<string, boolean>>({});
const templates = reactive<{ id: number; name: string }[]>([]);
const overrides = reactive<Record<string, number>>({});
const groupOverrides = reactive<Record<string, number>>({});
const merchantError = reactive({ value: false });
const templateError = reactive({ value: false });
const deliveryOptions = Object.values(DeliveryTypeEnum).map(
  ({ name, type }) => ({ label: name, value: type }),
);
const rowSelection = computed<
  TableProps<MigrationPreview['products'][number]>['rowSelection']
>(() => ({
  selectedRowKeys: selectedProducts.value,
  preserveSelectedRowKeys: true,
  getCheckboxProps: ({ name, product }) => ({
    'aria-label': `选择${name}（${product}）`,
    disabled: props.busy,
  }),
  onChange: (keys) => {
    selectedProducts.value = keys.map(String);
  },
}));
const canApplyBulk = computed(
  () =>
    !props.busy &&
    selectedProducts.value.length > 0 &&
    !!bulkAssignment.merchantId &&
    !!bulkAssignment.brandId,
);
const selectedMerchantIds = computed(() =>
  [...new Set(Object.values(assignments).map(({ merchantId }) => merchantId))]
    .filter((merchantId): merchantId is string => Boolean(merchantId))
    .toSorted(),
);
const categoryOptions = computed(() => {
  const catalog = new Map(
    props.preview.categories.map((item) => [item.id, item]),
  );
  return props.preview.categories.map(({ id, name, parentId }) => {
    const names = [name];
    const visited = new Set([id]);
    let parent = parentId === null ? undefined : catalog.get(parentId);
    while (parent && !visited.has(parent.id)) {
      names.unshift(parent.name);
      visited.add(parent.id);
      parent =
        parent.parentId === null ? undefined : catalog.get(parent.parentId);
    }
    return { label: `${names.join(' / ')}（#${id}）`, value: id };
  });
});
const ready = computed(() => {
  if (!props.eligible || props.busy) return false;
  if (
    props.preview.products.some(
      ({ product }) =>
        !assignments[product]?.merchantId || !assignments[product]?.brandId,
    )
  )
    return false;
  if (props.preview.groupChoices.some(({ name }) => !groupOverrides[name]))
    return false;
  if (
    selectedMerchantIds.value.some((merchantId) => {
      const settings = merchantSettings[merchantId];
      return (
        !settings?.deliveryTypes.length ||
        (settings.deliveryTypes.includes(DeliveryTypeEnum.EXPRESS.type) &&
          !settings.deliveryTemplateId)
      );
    })
  )
    return false;
  return props.preview.paths.every(
    ({ action, path }) => action !== 'CHOOSE' || !!overrides[path],
  );
});

let templateRequest: Promise<void> | undefined;
async function loadTemplates() {
  templateError.value = false;
  try {
    templates.splice(0, templates.length, ...(await getSimpleTemplateList()));
  } catch {
    templateError.value = true;
  }
}
async function loadBrands(merchantId: string) {
  if (brandsByMerchant[merchantId]?.length || brandsLoading[merchantId]) return;
  brandErrors[merchantId] = false;
  brandsLoading[merchantId] = true;
  try {
    const available = await getSimpleBrandList({ merchantId });
    brandsByMerchant[merchantId] = available.flatMap(({ id, name }) =>
      id ? [{ label: name, value: id }] : [],
    );
  } catch {
    brandErrors[merchantId] = true;
  } finally {
    brandsLoading[merchantId] = false;
  }
}
async function loadMerchants() {
  merchantError.value = false;
  try {
    merchants.splice(
      0,
      merchants.length,
      ...(await getAuthorizedYouzanProductMerchants()),
    );
  } catch {
    merchantError.value = true;
  }
}
function setMerchant(product: string, selected: number | string) {
  const merchantId = String(selected);
  assignments[product] = { merchantId, brandId: undefined };
  if (merchantId) {
    merchantSettings[merchantId] ??= { deliveryTypes: [] };
    void loadBrands(merchantId);
  }
}
function setBrand(product: string, selected: number | string) {
  const brandId = Number(selected);
  const assignment = assignments[product];
  if (assignment) assignment.brandId = brandId;
}
function selectAllProducts() {
  selectedProducts.value = props.preview.products.map(({ product }) => product);
}
function setBulkMerchant(merchantId: string) {
  bulkAssignment.merchantId = merchantId;
  bulkAssignment.brandId = undefined;
  void loadBrands(merchantId);
}
function applyBulkAssignment() {
  const { brandId, merchantId } = bulkAssignment;
  if (!canApplyBulk.value || !merchantId || !brandId) return;
  for (const product of selectedProducts.value) {
    assignments[product] = { merchantId, brandId };
  }
  selectedProducts.value = [];
}
function setDeliveryTypes(merchantId: string, selected: (number | string)[]) {
  const deliveryTypes = selected.map(Number);
  const settings = merchantSettings[merchantId];
  if (!settings) return;
  settings.deliveryTypes = deliveryTypes;
  if (!deliveryTypes.includes(DeliveryTypeEnum.EXPRESS.type)) {
    settings.deliveryTemplateId = undefined;
  } else if (templates.length === 0 && !templateRequest) {
    templateRequest = loadTemplates().finally(() => {
      templateRequest = undefined;
    });
  }
}
function start() {
  if (!ready.value) return;
  const products = Object.fromEntries(
    props.preview.products.map(({ product }) => {
      const assignment = assignments[product]!;
      return [
        product,
        { merchantId: assignment.merchantId!, brandId: assignment.brandId! },
      ];
    }),
  );
  const merchantsOptions = Object.fromEntries(
    selectedMerchantIds.value.map((merchantId) => {
      const settings = merchantSettings[merchantId!]!;
      return [
        merchantId,
        {
          deliveryTypes: [...settings.deliveryTypes],
          deliveryTemplateId: settings.deliveryTypes.includes(
            DeliveryTypeEnum.EXPRESS.type,
          )
            ? settings.deliveryTemplateId
            : undefined,
        },
      ];
    }),
  );
  emit('start', {
    products,
    merchants: merchantsOptions,
    categoryOverrides: { ...overrides },
    groupOverrides: { ...groupOverrides },
  });
}

watch(
  () => props.preview.groupChoices,
  (choices) => {
    for (const choice of choices) {
      if (choice.action === 'MATCH' && choice.candidates.length === 1) {
        groupOverrides[choice.name] ??= choice.candidates[0]!;
      }
    }
  },
  { immediate: true },
);

watch(selectedMerchantIds, (merchantIds) => {
  for (const merchantId of merchantIds) {
    merchantSettings[merchantId!] ??= { deliveryTypes: [] };
  }
});
onMounted(loadMerchants);
</script>

<template>
  <Form layout="vertical" :disabled="busy">
    <div
      v-if="preview.products.length"
      class="mb-3 flex flex-wrap items-center gap-2"
      role="group"
      aria-label="批量分配商家和品牌"
    >
      <Button
        :disabled="busy || selectedProducts.length === preview.products.length"
        @click="selectAllProducts"
      >
        全选整批（{{ preview.products.length }} 件）
      </Button>
      <span class="text-muted-foreground tabular-nums" role="status">
        已选 {{ selectedProducts.length }} 件
      </span>
      <Button
        v-if="selectedProducts.length"
        type="link"
        :disabled="busy"
        @click="selectedProducts = []"
      >
        清空勾选
      </Button>
      <Select
        :value="bulkAssignment.merchantId"
        class="w-44"
        aria-label="批量目标商家"
        :options="merchants"
        :field-names="{ label: 'name', value: 'id' }"
        :disabled="busy"
        placeholder="批量选择商家"
        show-search
        option-filter-prop="name"
        @change="setBulkMerchant(String($event))"
      />
      <Select
        v-model:value="bulkAssignment.brandId"
        class="w-44"
        aria-label="批量品牌"
        :options="brandsByMerchant[bulkAssignment.merchantId ?? ''] ?? []"
        :disabled="busy || !bulkAssignment.merchantId"
        :loading="brandsLoading[bulkAssignment.merchantId ?? '']"
        :placeholder="
          brandsByMerchant[bulkAssignment.merchantId ?? '']?.length === 0
            ? '该商家暂无启用品牌'
            : '批量选择品牌'
        "
        show-search
        option-filter-prop="label"
      />
      <Button
        v-if="
          bulkAssignment.merchantId &&
          !brandsLoading[bulkAssignment.merchantId] &&
          (brandErrors[bulkAssignment.merchantId] ||
            brandsByMerchant[bulkAssignment.merchantId]?.length === 0)
        "
        type="link"
        :disabled="busy"
        @click="loadBrands(bulkAssignment.merchantId!)"
      >
        {{
          brandErrors[bulkAssignment.merchantId]
            ? '重新加载品牌'
            : '刷新品牌列表'
        }}
      </Button>
      <Button :disabled="!canApplyBulk" @click="applyBulkAssignment">
        应用到所选商品
      </Button>
    </div>
    <Table
      :data-source="preview.products"
      :row-selection="rowSelection"
      row-key="product"
      size="small"
      :scroll="{ x: 900 }"
      class="mb-4"
    >
      <Table.Column title="来源商品" data-index="product" />
      <Table.Column title="商品名称" data-index="name" />
      <Table.Column title="目标商家" key="merchant">
        <template #default="{ record }">
          <Select
            :value="assignments[record.product]?.merchantId"
            class="w-full min-w-44"
            :aria-label="`目标商家 ${record.name}`"
            :options="merchants"
            :field-names="{ label: 'name', value: 'id' }"
            placeholder="选择已有商家"
            show-search
            option-filter-prop="name"
            @change="setMerchant(record.product, $event as string | number)"
          />
        </template>
      </Table.Column>
      <Table.Column title="品牌" key="brand">
        <template #default="{ record }">
          <Select
            :value="assignments[record.product]?.brandId"
            class="w-full min-w-44"
            :aria-label="`品牌 ${record.name}`"
            :options="
              brandsByMerchant[assignments[record.product]?.merchantId ?? ''] ??
              []
            "
            :disabled="!assignments[record.product]?.merchantId"
            :loading="
              brandsLoading[assignments[record.product]?.merchantId ?? '']
            "
            :placeholder="
              brandsByMerchant[assignments[record.product]?.merchantId ?? '']
                ?.length === 0
                ? '该商家暂无启用品牌'
                : '选择该商家的已有品牌'
            "
            show-search
            option-filter-prop="label"
            @change="setBrand(record.product, $event as string | number)"
          />
          <Button
            v-if="
              assignments[record.product]?.merchantId &&
              !brandsLoading[assignments[record.product]!.merchantId!] &&
              (brandErrors[assignments[record.product]!.merchantId!] ||
                brandsByMerchant[assignments[record.product]!.merchantId!]
                  ?.length === 0)
            "
            type="link"
            @click="loadBrands(assignments[record.product]!.merchantId!)"
          >
            {{
              brandErrors[assignments[record.product]!.merchantId!]
                ? '重新加载品牌'
                : '刷新品牌列表'
            }}
          </Button>
        </template>
      </Table.Column>
    </Table>
    <Button v-if="merchantError.value" type="link" @click="loadMerchants">
      重新加载商家
    </Button>

    <div class="grid gap-x-4 md:grid-cols-2">
      <div v-for="merchantId in selectedMerchantIds" :key="merchantId">
        <FormItem :label="`商家 ${merchantId} 的配送方式`" required>
          <CheckboxGroup
            :value="merchantSettings[merchantId]?.deliveryTypes ?? []"
            :options="deliveryOptions"
            @update:value="
              setDeliveryTypes(merchantId, $event as (number | string)[])
            "
          />
        </FormItem>
        <FormItem
          v-if="
            merchantSettings[merchantId]?.deliveryTypes.includes(
              DeliveryTypeEnum.EXPRESS.type,
            )
          "
          :label="`商家 ${merchantId} 的运费模板`"
          required
        >
          <Select
            v-model:value="merchantSettings[merchantId]!.deliveryTemplateId"
            :aria-label="`运费模板 ${merchantId}`"
            :options="templates"
            :field-names="{ label: 'name', value: 'id' }"
            placeholder="选择快递运费模板"
            show-search
            option-filter-prop="name"
          />
          <Button v-if="templateError.value" type="link" @click="loadTemplates">
            重新加载运费模板
          </Button>
        </FormItem>
      </div>
    </div>

    <Table
      v-if="preview.paths.length"
      :data-source="preview.paths"
      row-key="path"
      size="small"
      :scroll="{ x: 720 }"
    >
      <Table.Column title="来源分类" data-index="path" />
      <Table.Column title="匹配结果">
        <template #default="{ record }">
          {{ record.action === 'MATCH' ? '匹配到现有分类' : '请选择现有分类' }}
          {{
            record.candidates.length
              ? `（${record.candidates.map((id: number) => `#${id}`).join('、')}）`
              : ''
          }}
        </template>
      </Table.Column>
      <Table.Column title="目标分类">
        <template #default="{ record }">
          <Select
            v-model:value="overrides[record.path]"
            class="w-full min-w-40"
            :aria-label="`目标分类 ${record.path}`"
            allow-clear
            show-search
            option-filter-prop="label"
            :options="categoryOptions"
            :placeholder="
              record.action === 'CHOOSE' ? '必须选择分类' : '自动匹配，可调整'
            "
          />
        </template>
      </Table.Column>
    </Table>
    <Table
      v-if="preview.groupChoices.length"
      :data-source="preview.groupChoices"
      row-key="name"
      size="small"
      :scroll="{ x: 560 }"
    >
      <Table.Column title="来源分组" data-index="name" />
      <Table.Column title="匹配结果">
        <template #default="{ record }">
          {{ record.action === 'MATCH' ? '匹配到现有分组' : '请选择现有分组' }}
          {{
            record.candidates.length
              ? `（${record.candidates.map((id: number) => `#${id}`).join('、')}）`
              : ''
          }}
        </template>
      </Table.Column>
      <Table.Column title="目标分组">
        <template #default="{ record }">
          <Select
            v-model:value="groupOverrides[record.name]"
            class="w-full min-w-40"
            :aria-label="`目标分组 ${record.name}`"
            allow-clear
            show-search
            option-filter-prop="label"
            :options="
              preview.groupOptions.map((group) => ({
                label: `${group.name}（#${group.id}）`,
                value: group.id,
              }))
            "
            :placeholder="
              record.action === 'CHOOSE' ? '必须选择分组' : '自动匹配，可调整'
            "
          />
        </template>
      </Table.Column>
    </Table>
    <Button
      type="primary"
      class="mt-3"
      :loading="busy"
      :disabled="!ready"
      @click="start"
    >
      创建商品并保持下架
    </Button>
  </Form>
</template>
