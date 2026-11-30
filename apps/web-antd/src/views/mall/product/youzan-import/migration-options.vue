<script setup lang="ts">
import type { AxiosProgressEvent } from '#/api/infra/file';
import type {
  MigrationOptions,
  MigrationPreview,
} from '#/api/mall/product/youzan-import';

import { computed, onMounted, ref, watch } from 'vue';

import { DeliveryTypeEnum } from '@vben/constants';

import {
  Alert,
  Button,
  CheckboxGroup,
  Form,
  FormItem,
  Select,
  Table,
} from 'ant-design-vue';

import { uploadFile } from '#/api/infra/file';
import { getSimpleBrandList } from '#/api/mall/product/brand';
import { getAuthorizedYouzanProductMerchants } from '#/api/mall/product/youzan-import';
import { getSimpleTemplateList } from '#/api/mall/trade/delivery/expressTemplate';
import ImageUpload from '#/components/upload/image-upload.vue';

const props = defineProps<{
  busy: boolean;
  eligible: boolean;
  preview: MigrationPreview;
}>();
const emit = defineEmits<{ start: [options: MigrationOptions] }>();
const merchantId = ref<string>();
const brandId = ref<number>();
const deliveryTypes = ref<number[]>([]);
const deliveryTemplateId = ref<number>();
const overrides = ref<Record<string, number>>({});
const pictures = ref<Record<string, string>>({});
const uploads = ref(0);
const merchants = ref<{ id: string; name: string }[]>([]);
const brands = ref<{ label: string; value: number }[]>([]);
const templates = ref<{ id: number; name: string }[]>([]);
const merchantError = ref(false);
const templateError = ref(false);
const brandError = ref(false);
const needsTemplate = computed(() =>
  deliveryTypes.value.includes(DeliveryTypeEnum.EXPRESS.type),
);
const deliveryOptions = Object.values(DeliveryTypeEnum).map(
  ({ name, type }) => ({ label: name, value: type }),
);
const actions = {
  MATCH: '使用已有分类',
  CREATE: '创建新分类',
  CHOOSE: '请选择已有分类',
};
const categoryOptions = computed(() => {
  const catalog = new Map(
    props.preview.categories.map((item) => [item.id, item]),
  );
  return props.preview.categories.map(({ id, name, parentId }) => {
    const names = [name];
    const visited = new Set([id]);
    let parent = catalog.get(parentId);
    while (parent && !visited.has(parent.id)) {
      names.unshift(parent.name);
      visited.add(parent.id);
      parent = catalog.get(parent.parentId);
    }
    return { label: `${names.join(' / ')}（#${id}）`, value: id };
  });
});
const ready = computed(
  () =>
    props.eligible &&
    !uploads.value &&
    !props.busy &&
    !!merchantId.value &&
    !!brandId.value &&
    deliveryTypes.value.length > 0 &&
    (!needsTemplate.value || !!deliveryTemplateId.value) &&
    props.preview.paths.every(
      ({ action, path }) => action !== 'CHOOSE' || !!overrides.value[path],
    ),
);

async function uploadCategoryPicture(
  file: File,
  onUploadProgress?: AxiosProgressEvent,
) {
  uploads.value++;
  try {
    return await uploadFile({ file, scene: 'product' }, onUploadProgress);
  } finally {
    uploads.value--;
  }
}

async function loadMerchants() {
  merchantError.value = false;
  try {
    merchants.value = await getAuthorizedYouzanProductMerchants();
  } catch {
    merchantError.value = true;
  }
}
let brandRequest = 0;
async function loadBrands() {
  const current = ++brandRequest;
  brandId.value = undefined;
  brands.value = [];
  brandError.value = false;
  if (!merchantId.value) return;
  try {
    const available = await getSimpleBrandList({
      merchantId: merchantId.value,
    });
    if (current === brandRequest)
      brands.value = available.flatMap(({ id, name }) =>
        id ? [{ label: name, value: id }] : [],
      );
  } catch {
    if (current === brandRequest) brandError.value = true;
  }
}
async function loadTemplates() {
  templateError.value = false;
  try {
    templates.value = await getSimpleTemplateList();
  } catch {
    templateError.value = true;
  }
}
watch(merchantId, loadBrands);
watch(needsTemplate, (needed) => {
  if (needed && templates.value.length === 0) void loadTemplates();
  if (!needed) deliveryTemplateId.value = undefined;
});
onMounted(loadMerchants);

function start() {
  if (!ready.value || !merchantId.value || !brandId.value) return;
  const categoryPictures = Object.fromEntries(
    props.preview.paths.flatMap(({ action, path }) =>
      action === 'CREATE' && !overrides.value[path] && pictures.value[path]
        ? [[path, pictures.value[path]!]]
        : [],
    ),
  );
  emit('start', {
    merchantId: merchantId.value,
    brandId: brandId.value,
    deliveryTypes: [...deliveryTypes.value],
    deliveryTemplateId: needsTemplate.value
      ? deliveryTemplateId.value
      : undefined,
    categoryOverrides: { ...overrides.value },
    categoryPictures,
  });
}
</script>

<template>
  <Form layout="vertical" :disabled="busy">
    <div class="grid gap-x-4 md:grid-cols-2">
      <FormItem label="目标商家" html-for="migration-merchant" required>
        <Select
          id="migration-merchant"
          v-model:value="merchantId"
          :options="merchants"
          :field-names="{ label: 'name', value: 'id' }"
          placeholder="选择授权商家"
          show-search
          option-filter-prop="name"
        />
        <Button v-if="merchantError" type="link" @click="loadMerchants">
          重新加载商家
        </Button>
      </FormItem>
      <FormItem label="默认品牌" html-for="migration-brand" required>
        <Select
          id="migration-brand"
          v-model:value="brandId"
          :options="brands"
          :disabled="busy || !merchantId"
          placeholder="选择该商家的品牌"
          show-search
          option-filter-prop="label"
        />
        <Button v-if="brandError" type="link" @click="loadBrands">
          重新加载品牌
        </Button>
      </FormItem>
      <FormItem label="配送方式" required>
        <CheckboxGroup
          v-model:value="deliveryTypes"
          :options="deliveryOptions"
        />
      </FormItem>
      <FormItem
        v-if="needsTemplate"
        label="运费模板"
        html-for="migration-template"
        required
      >
        <Select
          id="migration-template"
          v-model:value="deliveryTemplateId"
          :options="templates"
          :field-names="{ label: 'name', value: 'id' }"
          placeholder="选择快递运费模板"
          show-search
          option-filter-prop="name"
        />
        <Button v-if="templateError" type="link" @click="loadTemplates">
          重新加载运费模板
        </Button>
      </FormItem>
    </div>
    <Table
      v-if="preview.paths.length"
      :data-source="preview.paths"
      row-key="path"
      size="small"
      :scroll="{ x: 800 }"
    >
      <Table.Column title="来源分类" data-index="path" />
      <Table.Column title="匹配结果">
        <template #default="{ record }">
          {{ actions[record.action as keyof typeof actions] }}
          <span v-if="record.candidates.length">（{{
              record.candidates.map((id: number) => `#${id}`).join('、')
            }}）</span>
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
              record.action === 'CHOOSE' ? '必须选择分类' : '使用匹配结果'
            "
          />
        </template>
      </Table.Column>
      <Table.Column title="新分类图片">
        <template #default="{ record }">
          <ImageUpload
            v-if="record.action === 'CREATE' && !overrides[record.path]"
            v-model:value="pictures[record.path]"
            scene="product"
            :max-size="3"
            :accept="['jpg', 'jpeg', 'png', 'bmp']"
            :api="uploadCategoryPicture"
            :disabled="busy"
            :show-description="false"
          />
          <span v-else>—</span>
        </template>
      </Table.Column>
    </Table>
    <p
      v-if="preview.paths.some(({ action }) => action === 'CREATE')"
      class="mt-2"
    >
      新分类可上传图片，留空时使用成功迁移的商品主图。
    </p>
    <Alert
      v-if="preview.disabledGroups.length"
      class="my-3"
      type="warning"
      show-icon
      message="以下商品分组已停用"
      :description="preview.disabledGroups.join('、')"
    />
    <Button
      type="primary"
      class="mt-3"
      @click="start"
      :loading="busy"
      :disabled="!ready"
    >
      开始迁移为下架商品
    </Button>
  </Form>
</template>
