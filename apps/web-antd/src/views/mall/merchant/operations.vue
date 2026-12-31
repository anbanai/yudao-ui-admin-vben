<script lang="ts" setup>
import type { TablePaginationConfig } from 'ant-design-vue';
import type { UploadRequestOption } from 'ant-design-vue/lib/vc-upload/interface';

import type { MerchantWorkbenchApi } from '#/api/merchant/workbench';

import { onMounted, reactive, ref } from 'vue';

import { Page } from '@vben/common-ui';
import { TradeOrderStatusEnum } from '@vben/constants';
import { fenToYuan, formatDateTime } from '@vben/utils';

import {
  Alert as AAlert,
  Button as AButton,
  Form as AForm,
  FormItem as AFormItem,
  Input as AInput,
  InputNumber as AInputNumber,
  Modal as AModal,
  RangePicker as ARangePicker,
  Select as ASelect,
  Switch as ASwitch,
  Table as ATable,
  TabPane as ATabPane,
  Tabs as ATabs,
  Textarea as ATextarea,
  Upload as AUpload,
  message,
  Upload,
} from 'ant-design-vue';

import { getMerchantSimpleTemplates } from '#/api/merchant/express-template';
import {
  buildMerchantProductPayload,
  buildMerchantProductUpdatePayload,
} from '#/api/merchant/product-form';
import {
  agreeMerchantAfterSale,
  createMerchantBrand,
  createMerchantProduct,
  createMerchantSfWaybill,
  disagreeMerchantAfterSale,
  getMerchantAfterSalePage,
  getMerchantBrandPage,
  getMerchantOrderPage,
  getMerchantProductCategories,
  getMerchantProductDetail,
  getMerchantProductPage,
  receiveMerchantAfterSale,
  refuseMerchantAfterSale,
  registerMerchantExchangeShipment,
  updateMerchantBrand,
  updateMerchantProduct,
  updateMerchantProductStatus,
  uploadMerchantProductImage,
} from '#/api/merchant/workbench';
import { getProductImageValidationError } from '#/components/upload/policy';

import { isPrintTaskQueued } from '../trade/logistics/sf/delivery-status';
import MerchantOrderDetail from './modules/order-detail.vue';

type WorkbenchTab = 'after-sales' | 'brands' | 'orders' | 'products';

const props = defineProps<{ ordersOnly?: boolean }>();
const activeTab = ref<WorkbenchTab>(props.ordersOnly ? 'orders' : 'products');
const loading = ref(false);
const loadFailed = ref(false);
const orderFilters = reactive({
  no: '',
  status: undefined as number | undefined,
  createTime: undefined as [string, string] | undefined,
});
const orderQuery = ref<{
  createTime?: [string, string];
  no?: string;
  status?: number;
}>({});
const orderStatuses = Object.values(TradeOrderStatusEnum);
const statusOptions = orderStatuses.map(({ status, name }) => ({
  value: status,
  label: name,
}));
const rows = ref<Record<string, any>[]>([]);
const total = ref(0);
const pageNo = ref(1);
const pageSize = ref(10);
const detailOrderId = ref<number>();
const printingOrderId = ref<number>();
const afterSaleOpen = ref(false);
const afterSaleSaving = ref(false);
const afterSaleAction = ref<'disagree' | 'refuse'>('disagree');
const afterSaleRow = ref<MerchantWorkbenchApi.AfterSale | null>(null);
const afterSaleReason = ref('');
const exchangeShipmentOpen = ref(false);
const exchangeShipmentSaving = ref(false);
const exchangeShipmentRow = ref<MerchantWorkbenchApi.AfterSale | null>(null);
const exchangeLogisticsId = ref<number>();
const exchangeLogisticsNo = ref('');
const productOpen = ref(false);
const productSaving = ref(false);
const productId = ref<number>();
const originalProduct = ref<MerchantWorkbenchApi.Product>();
const productSkus = ref<Array<{ label: string; price: number; stock: number }>>(
  [],
);
const productCategories = ref<MerchantWorkbenchApi.Category[]>([]);
const templates = ref<Awaited<ReturnType<typeof getMerchantSimpleTemplates>>>(
  [],
);
const merchantBrands = ref<MerchantWorkbenchApi.Brand[]>([]);
const productForm = reactive({
  name: '',
  categoryId: undefined as number | undefined,
  brandId: undefined as number | undefined,
  deliveryTemplateId: undefined as number | undefined,
  price: undefined as number | undefined,
  stock: 0,
  imageUrl: '',
  description: '',
});
const brandOpen = ref(false);
const brandSaving = ref(false);
const brandId = ref<number>();
const brandForm = reactive({
  name: '',
  picUrl: '',
  sort: 0,
  description: '',
  status: 0,
});

const tabs: Array<{ key: WorkbenchTab; label: string }> = [
  { key: 'products', label: '商品' },
  { key: 'brands', label: '品牌' },
  { key: 'orders', label: '履约订单' },
  { key: 'after-sales', label: '售后' },
];

const columns: Record<
  WorkbenchTab,
  Array<{ dataIndex?: string; key: string; title: string }>
> = {
  products: [
    { key: 'name', title: '商品名称', dataIndex: 'name' },
    { key: 'status', title: '状态', dataIndex: 'status' },
    { key: 'price', title: '价格', dataIndex: 'price' },
    { key: 'salesCount', title: '销量', dataIndex: 'salesCount' },
    { key: 'createTime', title: '创建时间', dataIndex: 'createTime' },
    { key: 'actions', title: '操作' },
  ],
  brands: [
    { key: 'name', title: '品牌名称', dataIndex: 'name' },
    { key: 'status', title: '状态', dataIndex: 'status' },
    { key: 'sort', title: '排序', dataIndex: 'sort' },
    { key: 'description', title: '品牌描述', dataIndex: 'description' },
    { key: 'actions', title: '操作' },
  ],
  orders: [
    { key: 'no', title: '履约单号', dataIndex: 'no' },
    { key: 'status', title: '履约状态', dataIndex: 'status' },
    { key: 'productCount', title: '商品数', dataIndex: 'productCount' },
    { key: 'payPrice', title: '实付金额', dataIndex: 'payPrice' },
    { key: 'deliveryTime', title: '发货时间', dataIndex: 'deliveryTime' },
    { key: 'actions', title: '操作' },
  ],
  'after-sales': [
    { key: 'no', title: '售后单号', dataIndex: 'no' },
    { key: 'way', title: '售后方式', dataIndex: 'way' },
    { key: 'status', title: '售后状态', dataIndex: 'status' },
    { key: 'orderNo', title: '订单号', dataIndex: 'orderNo' },
    { key: 'spuName', title: '商品/规格', dataIndex: 'spuName' },
    { key: 'refundPrice', title: '金额', dataIndex: 'refundPrice' },
    { key: 'actions', title: '操作' },
  ],
};

let listRequest = 0;

async function load() {
  const request = ++listRequest;
  loading.value = true;
  loadFailed.value = false;
  try {
    const params = { pageNo: pageNo.value, pageSize: pageSize.value };
    let result;
    if (activeTab.value === 'products') {
      result = await getMerchantProductPage(params);
    } else if (activeTab.value === 'brands') {
      result = await getMerchantBrandPage(params);
    } else if (activeTab.value === 'orders') {
      result = await getMerchantOrderPage({ ...params, ...orderQuery.value });
    } else {
      result = await getMerchantAfterSalePage(params);
    }
    if (request !== listRequest) return;
    rows.value = result.list;
    total.value = result.total;
  } catch {
    if (request !== listRequest) return;
    rows.value = [];
    total.value = 0;
    loadFailed.value = true;
  } finally {
    if (request === listRequest) loading.value = false;
  }
}

async function loadProductOptions() {
  const [categories, brands] = await Promise.all([
    getMerchantProductCategories(),
    getMerchantBrandPage({ pageNo: 1, pageSize: 200 }),
  ]);
  productCategories.value = categories;
  merchantBrands.value = brands.list;
}

function switchTab(key: number | string) {
  const tab = tabs.find((item) => item.key === key);
  if (!tab) return;
  rows.value = [];
  total.value = 0;
  activeTab.value = tab.key;
  pageNo.value = 1;
  void load();
}

function searchOrders() {
  orderQuery.value = {
    no: orderFilters.no?.trim() || undefined,
    status: orderFilters.status,
    createTime: orderFilters.createTime,
  };
  pageNo.value = 1;
  void load();
}

function resetOrderFilters() {
  Object.assign(orderFilters, {
    no: '',
    status: undefined,
    createTime: undefined,
  });
  searchOrders();
}

function resetProductForm() {
  productId.value = undefined;
  originalProduct.value = undefined;
  productSkus.value = [];
  Object.assign(productForm, {
    name: '',
    categoryId: undefined,
    brandId: undefined,
    deliveryTemplateId: undefined,
    price: undefined,
    stock: 0,
    imageUrl: '',
    description: '',
  });
}

async function openProduct(row?: MerchantWorkbenchApi.Product) {
  try {
    resetProductForm();
    templates.value = [];
    if (row?.id) {
      productId.value = row.id;
      const detail = await getMerchantProductDetail(row.id);
      originalProduct.value = detail;
      productSkus.value = (detail.skus ?? []).map((sku, index) => ({
        label:
          sku.properties
            ?.map((item: { valueName?: string }) => item.valueName)
            .join(' / ') || `规格 ${index + 1}`,
        price: (sku.price ?? 0) / 100,
        stock: sku.stock ?? 0,
      }));
      const sku = detail.skus?.[0];
      Object.assign(productForm, {
        name: detail.name || '',
        categoryId: detail.categoryId,
        brandId: detail.brandId,
        deliveryTemplateId: detail.deliveryTemplateId,
        price: sku?.price === undefined ? undefined : sku.price / 100,
        stock: sku?.stock ?? 0,
        imageUrl: detail.picUrl || '',
        description: detail.description || '',
      });
    }
    if (
      !originalProduct.value ||
      originalProduct.value.deliveryTypes?.includes(1)
    ) {
      templates.value = await getMerchantSimpleTemplates();
    }
    productOpen.value = true;
  } catch {
    message.error('商品资料加载失败');
  }
}

function beforeProductImageUpload(file: File) {
  const validationError = getProductImageValidationError(file.name, file.size);
  if (validationError) {
    message.error(validationError);
    return Upload.LIST_IGNORE;
  }
  return true;
}

async function saveProduct() {
  try {
    const values = {
      brandId: productForm.brandId!,
      deliveryTemplateId: productForm.deliveryTemplateId,
      categoryId: productForm.categoryId!,
      description: productForm.description,
      imageUrl: productForm.imageUrl,
      name: productForm.name,
      price: productForm.price!,
      stock: productForm.stock,
    };
    const payload = originalProduct.value
      ? buildMerchantProductUpdatePayload(
          originalProduct.value,
          values,
          originalProduct.value.specType
            ? productSkus.value
            : [{ price: productForm.price!, stock: productForm.stock }],
        )
      : buildMerchantProductPayload(values);
    productSaving.value = true;
    if (productId.value) {
      await updateMerchantProduct({ ...payload, id: productId.value });
      message.success('商品已更新');
    } else {
      await createMerchantProduct(payload);
      message.success('商品已创建并上架');
    }
    productOpen.value = false;
    await load();
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('请')) {
      message.warning(error.message);
    } else {
      message.error('商品保存失败，请检查商品资料后重试');
    }
  } finally {
    productSaving.value = false;
  }
}

function resetBrandForm() {
  brandId.value = undefined;
  Object.assign(brandForm, {
    name: '',
    picUrl: '',
    sort: 0,
    description: '',
    status: 0,
  });
}

function openBrand(row?: MerchantWorkbenchApi.Brand) {
  resetBrandForm();
  if (row?.id) {
    brandId.value = row.id;
    Object.assign(brandForm, row);
  }
  brandOpen.value = true;
}

async function saveBrand() {
  if (!brandForm.name.trim() || !brandForm.picUrl.trim()) {
    message.warning('请填写品牌名称并上传品牌图片');
    return;
  }
  brandSaving.value = true;
  try {
    const payload = {
      ...brandForm,
      name: brandForm.name.trim(),
      picUrl: brandForm.picUrl.trim(),
    };
    if (brandId.value) {
      await updateMerchantBrand({ ...payload, id: brandId.value });
      message.success('品牌已更新');
    } else {
      await createMerchantBrand(payload);
      message.success('品牌已创建');
    }
    brandOpen.value = false;
    await load();
    await loadProductOptions();
  } catch {
    message.error('品牌保存失败，请检查名称和图片后重试');
  } finally {
    brandSaving.value = false;
  }
}

async function uploadImage(
  option: UploadRequestOption,
  target: 'brand' | 'product',
) {
  try {
    const url = await uploadMerchantProductImage(option.file as File);
    if (target === 'product') productForm.imageUrl = url;
    else brandForm.picUrl = url;
    option.onSuccess?.(url);
    message.success('图片已上传');
  } catch (error) {
    option.onError?.(error as Error);
    message.error('图片上传失败');
  }
}

async function toggleProductStatus(row: MerchantWorkbenchApi.Product) {
  if (!row.id) return;
  try {
    await updateMerchantProductStatus({
      id: row.id,
      status: row.status === 1 ? 0 : 1,
    });
    message.success(row.status === 1 ? '商品已下架' : '商品已上架');
    await load();
  } catch {
    message.error('商品状态更新失败');
  }
}

async function submitSfDelivery(row: MerchantWorkbenchApi.Order) {
  if (!row.id || printingOrderId.value !== undefined) return;
  printingOrderId.value = row.id;
  try {
    const result = await createMerchantSfWaybill({ subOrderId: row.id });
    if (result.printStatus === 'SUCCESS') {
      message.success('顺丰面单已打印');
    } else if (isPrintTaskQueued(result.printStatus)) {
      message.success('顺丰运单已创建，等待本店打印设备处理');
    } else {
      message.error(
        result.errorMessage ||
          (result.printStatus === 'UNKNOWN'
            ? '打印结果未知，请联系平台核对后再处理'
            : '顺丰打单未完成，请联系平台核对运单状态'),
      );
    }
  } catch {
    // The merchant request client displays the server or network failure.
  } finally {
    printingOrderId.value = undefined;
    await load();
  }
}

async function approveAfterSale(row: MerchantWorkbenchApi.AfterSale) {
  if (!row.id) return;
  try {
    await agreeMerchantAfterSale(row.id);
    message.success('已同意售后');
    await load();
  } catch {
    message.error('售后操作失败');
  }
}

function openAfterSaleReason(
  row: MerchantWorkbenchApi.AfterSale,
  action: 'disagree' | 'refuse',
) {
  afterSaleRow.value = row;
  afterSaleAction.value = action;
  afterSaleReason.value = '';
  afterSaleOpen.value = true;
}

async function submitAfterSaleReason() {
  if (!afterSaleRow.value?.id || !afterSaleReason.value.trim()) {
    message.warning('请填写处理意见');
    return;
  }
  afterSaleSaving.value = true;
  try {
    await (afterSaleAction.value === 'disagree'
      ? disagreeMerchantAfterSale({
          id: afterSaleRow.value.id,
          auditReason: afterSaleReason.value.trim(),
        })
      : refuseMerchantAfterSale({
          id: afterSaleRow.value.id,
          refuseMemo: afterSaleReason.value.trim(),
        }));
    message.success('售后处理完成');
    afterSaleOpen.value = false;
    await load();
  } finally {
    afterSaleSaving.value = false;
  }
}

async function receiveAfterSale(row: MerchantWorkbenchApi.AfterSale) {
  if (!row.id) return;
  try {
    await receiveMerchantAfterSale(row.id);
    message.success('已确认收货');
    await load();
  } catch {
    message.error('售后操作失败');
  }
}

function openExchangeShipment(row: MerchantWorkbenchApi.AfterSale) {
  exchangeShipmentRow.value = row;
  exchangeLogisticsId.value = undefined;
  exchangeLogisticsNo.value = '';
  exchangeShipmentOpen.value = true;
}

async function submitExchangeShipment() {
  const row = exchangeShipmentRow.value;
  if (
    !row?.id ||
    !exchangeLogisticsId.value ||
    !exchangeLogisticsNo.value.trim()
  ) {
    message.warning('请填写物流公司编号和物流单号');
    return;
  }
  exchangeShipmentSaving.value = true;
  try {
    await registerMerchantExchangeShipment({
      id: row.id,
      logisticsId: exchangeLogisticsId.value,
      logisticsNo: exchangeLogisticsNo.value.trim(),
    });
    message.success('换货运单已登记');
    exchangeShipmentOpen.value = false;
    await load();
  } finally {
    exchangeShipmentSaving.value = false;
  }
}

function afterSaleStatusLabel(row: MerchantWorkbenchApi.AfterSale) {
  const labels: Record<number, string> = {
    10: '申请中',
    20: row.way === 30 ? '待寄回旧件' : '商品待退货',
    30: '待商家收货',
    40: '等待退款',
    41: '待商家寄出',
    42: '待买家收货',
    50: row.way === 30 ? '换货完成' : '完成',
    61: '买家取消',
    62: '商家拒绝',
    63: row.way === 30 ? '商家拒收旧件' : '商家拒收货',
  };
  return labels[row.status ?? -1] || '未知状态';
}

function afterSaleSkuSummary(row: MerchantWorkbenchApi.AfterSale) {
  const properties = row.properties
    ?.map((item) => item.valueName)
    .filter(Boolean)
    .join(' / ');
  return `${properties || `SKU ${row.skuId ?? '-'}`} · ${row.count ?? 0} 件`;
}

onMounted(() => {
  void load();
  if (props.ordersOnly) return;
  void loadProductOptions().catch(() =>
    message.error('商品分类或品牌加载失败'),
  );
});
</script>

<template>
  <Page auto-content-height>
    <div class="merchant-operations">
      <ATabs v-if="!ordersOnly" :active-key="activeTab" @change="switchTab">
        <ATabPane v-for="tab in tabs" :key="tab.key" :tab="tab.label" />
      </ATabs>
      <div v-if="!ordersOnly" class="table-toolbar">
        <AButton
          v-if="activeTab === 'products'"
          type="primary"
          @click="openProduct()"
        >
          新建商品
        </AButton>
        <AButton
          v-else-if="activeTab === 'brands'"
          type="primary"
          @click="openBrand()"
        >
          新建品牌
        </AButton>
      </div>
      <AForm
        v-if="activeTab === 'orders'"
        :model="orderFilters"
        layout="inline"
        class="mb-3 gap-y-2"
        @finish="searchOrders"
      >
        <AFormItem label="履约单号">
          <AInput
            v-model:value="orderFilters.no"
            allow-clear
            placeholder="请输入履约单号"
          />
        </AFormItem>
        <AFormItem label="履约状态">
          <ASelect
            v-model:value="orderFilters.status"
            allow-clear
            class="w-32"
            :options="statusOptions"
            placeholder="全部状态"
          />
        </AFormItem>
        <AFormItem label="创建时间">
          <ARangePicker
            v-model:value="orderFilters.createTime"
            show-time
            value-format="YYYY-MM-DD HH:mm:ss"
          />
        </AFormItem>
        <AButton html-type="submit" type="primary">搜索</AButton>
        <AButton class="ml-2" @click="resetOrderFilters">重置</AButton>
      </AForm>
      <AAlert v-if="loadFailed" type="error" message="数据加载失败">
        <template #action>
          <AButton size="small" @click="load">重试</AButton>
        </template>
      </AAlert>
      <ATable
        v-else
        :columns="columns[activeTab]"
        :data-source="rows"
        :loading="loading"
        :pagination="{
          current: pageNo,
          pageSize,
          total,
          showSizeChanger: true,
        }"
        row-key="id"
        @change="
          (pagination: TablePaginationConfig) => {
            pageNo = pagination.current || 1;
            pageSize = pagination.pageSize || 10;
            load();
          }
        "
      >
        <template #bodyCell="{ column, record }">
          <template v-if="activeTab === 'orders' && column.key === 'no'">
            <AButton
              type="link"
              size="small"
              @click="detailOrderId = record.id"
            >
              {{ record.no || record.id }}
            </AButton>
          </template>
          <template v-if="activeTab === 'orders' && column.key === 'status'">
            {{
              orderStatuses.find((item) => item.status === record.status)
                ?.name || '未知状态'
            }}
          </template>
          <template v-if="activeTab === 'after-sales' && column.key === 'way'">
            {{
              record.way === 30
                ? '换货'
                : record.way === 20
                  ? '退货退款'
                  : '仅退款'
            }}
          </template>
          <template
            v-if="activeTab === 'after-sales' && column.key === 'spuName'"
          >
            <div>{{ record.spuName }}</div>
            <div class="text-xs text-gray-500">
              {{ afterSaleSkuSummary(record) }}
            </div>
          </template>
          <template
            v-if="activeTab === 'after-sales' && column.key === 'status'"
          >
            {{ afterSaleStatusLabel(record) }}
          </template>
          <template
            v-if="activeTab === 'after-sales' && column.key === 'refundPrice'"
          >
            {{
              record.way === 30
                ? '不涉及退款'
                : `¥${fenToYuan(record.refundPrice ?? 0)}`
            }}
          </template>
          <template
            v-if="activeTab === 'orders' && column.key === 'deliveryTime'"
          >
            {{ formatDateTime(record.deliveryTime) || '—' }}
          </template>
          <template v-if="activeTab === 'orders' && column.key === 'payPrice'">
            ¥{{ fenToYuan(record.payPrice ?? 0) }}
          </template>
          <template v-if="column.key === 'price' && activeTab === 'products'">
            ¥{{ ((record.price || 0) / 100).toFixed(2) }}
          </template>
          <template v-if="column.key === 'actions' && activeTab === 'products'">
            <AButton type="link" size="small" @click="openProduct(record)">
              编辑
            </AButton>
            <AButton
              type="link"
              size="small"
              @click="toggleProductStatus(record)"
            >
              {{ record.status === 1 ? '下架' : '上架' }}
            </AButton>
          </template>
          <template
            v-else-if="column.key === 'actions' && activeTab === 'brands'"
          >
            <AButton type="link" size="small" @click="openBrand(record)">
              编辑
            </AButton>
          </template>
          <template
            v-else-if="column.key === 'actions' && activeTab === 'orders'"
          >
            <AButton
              v-if="record.status === 10"
              type="link"
              size="small"
              :loading="printingOrderId === record.id"
              :disabled="
                printingOrderId !== undefined && printingOrderId !== record.id
              "
              @click="submitSfDelivery(record)"
            >
              顺丰打单
            </AButton>
          </template>
          <template
            v-else-if="column.key === 'actions' && activeTab === 'after-sales'"
          >
            <template v-if="record.status === 10">
              <AButton
                type="link"
                size="small"
                @click="approveAfterSale(record)"
              >
                同意
              </AButton>
              <AButton
                type="link"
                size="small"
                danger
                @click="openAfterSaleReason(record, 'disagree')"
              >
                拒绝
              </AButton>
            </template>
            <template v-else-if="record.status === 30">
              <AButton
                type="link"
                size="small"
                @click="receiveAfterSale(record)"
              >
                确认收货
              </AButton>
              <AButton
                type="link"
                size="small"
                danger
                @click="openAfterSaleReason(record, 'refuse')"
              >
                拒收
              </AButton>
            </template>
            <AButton
              v-if="record.way === 30 && record.status === 41"
              type="link"
              size="small"
              @click="openExchangeShipment(record)"
            >
              登记补发运单
            </AButton>
          </template>
        </template>
      </ATable>
    </div>
    <AModal
      v-model:open="productOpen"
      :title="productId ? '编辑商品' : '新建商品'"
      :confirm-loading="productSaving"
      width="720px"
      destroy-on-close
      @ok="saveProduct"
    >
      <AForm layout="vertical">
        <AFormItem label="商品名称" required>
          <AInput v-model:value="productForm.name" :maxlength="120" />
        </AFormItem>
        <div class="form-grid">
          <AFormItem label="商品分类" required>
            <ASelect
              v-model:value="productForm.categoryId"
              :options="
                productCategories.map((item) => ({
                  label: item.name,
                  value: item.id,
                }))
              "
              placeholder="请选择启用分类"
            />
          </AFormItem>
          <AFormItem label="品牌" required>
            <ASelect
              v-model:value="productForm.brandId"
              :options="
                merchantBrands.map((item) => ({
                  label: item.name,
                  value: item.id,
                }))
              "
              placeholder="请选择本商家的品牌"
            />
          </AFormItem>
          <AFormItem
            v-if="
              !originalProduct || originalProduct.deliveryTypes?.includes(1)
            "
            label="运费模板"
            required
          >
            <ASelect
              v-model:value="productForm.deliveryTemplateId"
              :options="
                templates.map(({ id, name, senderCity }) => ({
                  value: id,
                  label: senderCity ? `${name} · ${senderCity}` : name,
                }))
              "
              placeholder="请选择本商家的运费模板"
            />
          </AFormItem>
          <AFormItem
            v-if="!originalProduct?.specType"
            label="销售价（元）"
            required
          >
            <AInputNumber
              v-model:value="productForm.price"
              class="w-full"
              :min="0.01"
              :precision="2"
            />
          </AFormItem>
          <AFormItem v-if="!originalProduct?.specType" label="库存" required>
            <AInputNumber
              v-model:value="productForm.stock"
              class="w-full"
              :min="0"
              :precision="0"
            />
          </AFormItem>
        </div>
        <AFormItem v-if="originalProduct?.specType" label="规格价格和库存">
          <div
            v-for="(sku, index) in productSkus"
            :key="index"
            class="form-grid"
          >
            <span>{{ sku.label }}</span>
            <div class="flex gap-2">
              <AInputNumber
                v-model:value="sku.price"
                :min="0.01"
                :precision="2"
                addon-before="¥"
              />
              <AInputNumber
                v-model:value="sku.stock"
                :min="0"
                :precision="0"
                addon-before="库存"
              />
            </div>
          </div>
        </AFormItem>
        <AFormItem label="商品主图" required>
          <div class="image-field">
            <img
              v-if="productForm.imageUrl"
              :src="productForm.imageUrl"
              alt="商品主图"
            />
            <AUpload
              :before-upload="beforeProductImageUpload"
              :custom-request="
                (option: UploadRequestOption) => uploadImage(option, 'product')
              "
              :show-upload-list="false"
            >
              <AButton>上传主图</AButton>
            </AUpload>
          </div>
        </AFormItem>
        <AFormItem label="商品介绍">
          <ATextarea
            v-model:value="productForm.description"
            :rows="4"
            :maxlength="2000"
            show-count
          />
        </AFormItem>
      </AForm>
    </AModal>
    <AModal
      v-model:open="exchangeShipmentOpen"
      title="登记换货运单"
      :confirm-loading="exchangeShipmentSaving"
      @ok="submitExchangeShipment"
    >
      <AForm layout="vertical">
        <AFormItem label="物流公司编号" required>
          <AInputNumber
            v-model:value="exchangeLogisticsId"
            class="w-full"
            :min="1"
          />
        </AFormItem>
        <AFormItem label="物流单号" required>
          <AInput v-model:value="exchangeLogisticsNo" :maxlength="64" />
        </AFormItem>
      </AForm>
    </AModal>
    <AModal
      v-model:open="brandOpen"
      :title="brandId ? '编辑品牌' : '新建品牌'"
      :confirm-loading="brandSaving"
      destroy-on-close
      @ok="saveBrand"
    >
      <AForm layout="vertical">
        <AFormItem label="品牌名称" required>
          <AInput v-model:value="brandForm.name" :maxlength="80" />
        </AFormItem>
        <AFormItem label="品牌图片" required>
          <div class="image-field">
            <img
              v-if="brandForm.picUrl"
              :src="brandForm.picUrl"
              alt="品牌图片"
            />
            <AUpload
              :before-upload="beforeProductImageUpload"
              :custom-request="
                (option: UploadRequestOption) => uploadImage(option, 'brand')
              "
              :show-upload-list="false"
            >
              <AButton>上传图片</AButton>
            </AUpload>
          </div>
        </AFormItem>
        <AFormItem label="品牌描述">
          <ATextarea
            v-model:value="brandForm.description"
            :rows="3"
            :maxlength="500"
            show-count
          />
        </AFormItem>
        <AFormItem label="排序">
          <AInputNumber
            v-model:value="brandForm.sort"
            class="w-full"
            :min="0"
            :precision="0"
          />
        </AFormItem>
        <AFormItem label="状态">
          <ASwitch
            :checked="brandForm.status === 0"
            checked-children="启用"
            un-checked-children="停用"
            @change="
              (enabled) => {
                brandForm.status = enabled === true ? 0 : 1;
              }
            "
          />
        </AFormItem>
      </AForm>
    </AModal>
    <MerchantOrderDetail
      v-if="detailOrderId !== undefined"
      :key="detailOrderId"
      :sub-order-id="detailOrderId"
      @close="detailOrderId = undefined"
    />
    <AModal
      v-model:open="afterSaleOpen"
      :title="afterSaleAction === 'disagree' ? '拒绝售后' : '拒绝收货'"
      :confirm-loading="afterSaleSaving"
      @ok="submitAfterSaleReason"
    >
      <AForm layout="vertical">
        <AFormItem label="处理意见" required>
          <ATextarea
            v-model:value="afterSaleReason"
            :rows="4"
            :maxlength="500"
            show-count
          />
        </AFormItem>
      </AForm>
    </AModal>
  </Page>
</template>

<style scoped>
.merchant-operations {
  padding: 16px 24px;
}

.table-toolbar {
  display: flex;
  justify-content: flex-end;
  margin: 12px 0;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
}

.image-field {
  display: flex;
  gap: 12px;
  align-items: center;
}

.image-field img {
  width: 72px;
  height: 72px;
  object-fit: cover;
}

@media (max-width: 640px) {
  .form-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
