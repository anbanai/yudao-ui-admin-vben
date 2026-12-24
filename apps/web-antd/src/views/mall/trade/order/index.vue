<script lang="ts" setup>
import type { VxeTableGridOptions } from '#/adapter/vxe-table';
import type { MallOrderApi } from '#/api/mall/trade/order';

import { onActivated, onDeactivated, ref } from 'vue';
import { useRouter } from 'vue-router';

import { DocAlert, Page, useVbenModal } from '@vben/common-ui';
import {
  DeliveryTypeEnum,
  DICT_TYPE,
  TradeOrderStatusEnum,
} from '@vben/constants';
import { downloadFileFromBlobPart, fenToYuan } from '@vben/utils';

import { Image, List, message, Tag } from 'ant-design-vue';

import { ACTION_ICON, TableAction, useVbenVxeGrid } from '#/adapter/vxe-table';
import { exportOrder, getOrder, getOrderPage } from '#/api/mall/trade/order';
import { DictTag } from '#/components/dict-tag';
import { $t } from '#/locales';

import {
  combinationStatusLabel,
  orderAfterSaleLabel,
} from './after-sale-status';
import {
  isBatchSfMerchantOrderSelectable,
  isBatchSizeValid,
} from './batch-shipping';
import { useGridColumns, useGridFormSchema } from './data';
import DeliveryForm from './modules/delivery-form.vue';
import ItemAfterSaleTag from './modules/item-after-sale-tag.vue';
import RemarkForm from './modules/remark-form.vue';
import SfBatchDeliveryForm from './modules/sf-batch-delivery-form.vue';
import { getOrderRemarkItems } from './remark-display';
import { useOrderReprintAction } from './reprint-action';

const reprintAction = useOrderReprintAction();
const { push } = useRouter();

const [DeliveryFormModal, deliveryFormModalApi] = useVbenModal({
  connectedComponent: DeliveryForm,
  destroyOnClose: true,
});

const [RemarkFormModal, remarkFormModalApi] = useVbenModal({
  connectedComponent: RemarkForm,
  destroyOnClose: true,
});

const [SfBatchDeliveryFormModal, sfBatchDeliveryFormModalApi] = useVbenModal({
  connectedComponent: SfBatchDeliveryForm,
  destroyOnClose: true,
});

const selectedOrders = ref<MallOrderApi.Order[]>([]);
// 只传递已成功查询的条件，避免未提交的表单修改影响打单范围。
const fulfillmentFilter = ref<MallOrderApi.FulfillmentFilter>({});

/** 列表在选择履约商家后仅展示该商家的商品。 */
function visibleOrderItems(order: MallOrderApi.Order) {
  const merchantId = fulfillmentFilter.value.merchantId;
  const shippingCardId = fulfillmentFilter.value.shippingCardId;
  if (merchantId === undefined) return order.items || [];
  const subOrderIds = new Set(
    (order.subOrders || [])
      .filter(
        (sub) =>
          sub.merchantId === merchantId &&
          (shippingCardId === undefined ||
            sub.shippingCardId === shippingCardId),
      )
      .map((sub) => sub.id),
  );
  return (order.items || []).filter(
    (item) =>
      item.subOrderId !== null &&
      item.subOrderId !== undefined &&
      subOrderIds.has(item.subOrderId),
  );
}

/** 刷新表格 */
function handleRefresh() {
  gridApi.query();
}

/** 导出当前筛选结果 */
async function handleExport() {
  const data = await exportOrder(await gridApi.formApi.getValues());
  downloadFileFromBlobPart({ fileName: '订单列表.xls', source: data });
}

/** 详情 */
function handleDetail(row: MallOrderApi.Order) {
  push({ name: 'TradeOrderDetail', params: { id: row.id } });
}

/** 发货 */
async function handleDelivery(row: MallOrderApi.Order) {
  if (row.id) deliveryFormModalApi.setData(await getOrder(row.id)).open();
}

/** 创建顺丰运单和持久化打印任务；PrintBridge success 后由服务端发货。 */
async function handleSfDelivery(row: MallOrderApi.Order) {
  if (fulfillmentFilter.value.merchantId === undefined) {
    message.warning('请先选择履约商家和发货档案，再按该档案的商品打单');
    return;
  }
  if (row.id) {
    sfBatchDeliveryFormModalApi
      .setData({
        orders: [await getOrder(row.id)],
        fulfillmentFilter: fulfillmentFilter.value,
      })
      .open();
  }
}

function handleBatchSfDelivery() {
  if (fulfillmentFilter.value.merchantId === undefined) {
    message.warning('请先选择履约商家和发货档案，再按该档案的商品打单');
    return;
  }
  if (!isBatchSizeValid(selectedOrders.value.length)) {
    message.warning('请选择 1 至 100 个待发货快递订单');
    return;
  }
  sfBatchDeliveryFormModalApi
    .setData({
      orders: selectedOrders.value,
      fulfillmentFilter: fulfillmentFilter.value,
    })
    .open();
}

function handleSelectionChange() {
  selectedOrders.value = gridApi.grid?.getCheckboxRecords() || [];
}

/** 备注 */
function handleRemark(row: MallOrderApi.Order) {
  remarkFormModalApi.setData(row).open();
}

const [Grid, gridApi] = useVbenVxeGrid({
  formOptions: {
    schema: useGridFormSchema(),
    submitOnEnter: true,
  },
  gridOptions: {
    expandConfig: {
      trigger: 'row',
      expandAll: true,
      padding: true,
    },
    columns: useGridColumns(),
    checkboxConfig: {
      checkMethod: ({ row }: { row: MallOrderApi.Order }) =>
        isBatchSfMerchantOrderSelectable(
          row,
          fulfillmentFilter.value.merchantId,
          fulfillmentFilter.value.shippingCardId,
        ),
    },
    height: 'auto',
    keepSource: true,
    proxyConfig: {
      ajax: {
        query: async ({ page }, formValues) => {
          selectedOrders.value = [];
          await gridApi.grid?.clearCheckboxRow();
          const query = { ...formValues };
          const result = await getOrderPage({
            pageNo: page.currentPage,
            pageSize: page.pageSize,
            ...query,
          });
          fulfillmentFilter.value = {
            merchantId: query.merchantId ?? undefined,
            shippingCardId: query.shippingCardId ?? undefined,
          };
          return result;
        },
      },
    },
    rowConfig: {
      keyField: 'id',
      isHover: true,
    },
    toolbarConfig: {
      refresh: true,
      search: true,
    },
  } as VxeTableGridOptions<MallOrderApi.Order>,
  gridEvents: {
    checkboxChange: handleSelectionChange,
    checkboxAll: handleSelectionChange,
  },
});
let returningToTab = false;
onDeactivated(() => {
  returningToTab = true;
});
onActivated(() => {
  if (returningToTab) {
    returningToTab = false;
    void gridApi.query();
  }
});
</script>

<template>
  <Page auto-content-height content-class="flex flex-col overflow-hidden">
    <template #doc>
      <DocAlert
        title="【交易】交易订单"
        url="https://doc.iocoder.cn/mall/trade-order/"
      />
      <DocAlert
        title="【交易】购物车"
        url="https://doc.iocoder.cn/mall/trade-cart/"
      />
    </template>

    <DeliveryFormModal @success="handleRefresh" />
    <SfBatchDeliveryFormModal @success="handleRefresh" />
    <RemarkFormModal @success="handleRefresh" />
    <Grid class="min-h-0 flex-1" table-title="订单列表">
      <template #toolbar-tools>
        <TableAction
          :actions="[
            {
              label: $t('ui.actionTitle.export'),
              type: 'primary',
              icon: ACTION_ICON.DOWNLOAD,
              auth: ['trade:order:export'],
              onClick: handleExport,
            },
            {
              label: `批量发货${selectedOrders.length ? ` (${selectedOrders.length})` : ''}`,
              type: 'primary',
              icon: ACTION_ICON.AUDIT,
              auth: ['trade:logistics:sf-waybill:create'],
              disabled:
                selectedOrders.length === 0 || selectedOrders.length > 100,
              onClick: handleBatchSfDelivery,
            },
          ]"
        />
      </template>
      <template #order_status="{ row }">
        <div class="inline-flex items-center gap-1 whitespace-nowrap">
          <span v-if="orderAfterSaleLabel(row.status, row.items)">{{
            orderAfterSaleLabel(row.status, row.items)
          }}</span>
          <DictTag
            v-else
            :type="DICT_TYPE.TRADE_ORDER_STATUS"
            :value="row.status"
          />
          <Tag
            v-if="
              row.type === 3 && combinationStatusLabel(row.combinationStatus)
            "
            color="blue"
          >
            {{ combinationStatusLabel(row.combinationStatus) }}
          </Tag>
        </div>
      </template>
      <template #expand_content="{ row }">
        <List item-layout="vertical" :data-source="visibleOrderItems(row)">
          <template #renderItem="{ item }">
            <List.Item>
              <List.Item.Meta>
                <template #title>
                  {{ item.spuName }}
                  <Tag
                    color="blue"
                    v-for="property in item.properties"
                    :key="property.propertyId"
                  >
                    {{ property.propertyName }} : {{ property.valueName }}
                  </Tag>
                </template>
                <template #avatar>
                  <Image :src="item.picUrl" :width="40" :height="40" />
                </template>
                <template #description>
                  {{
                    `原价：${fenToYuan(item.price)} 元 / 数量：${item.count} 个`
                  }}
                  |
                  <ItemAfterSaleTag :item="item" />
                </template>
              </List.Item.Meta>
            </List.Item>
          </template>
        </List>
        <div
          v-if="getOrderRemarkItems(row, fulfillmentFilter).length > 0"
          class="mt-2 space-y-1 border-t border-solid border-red-100 bg-red-50 px-3 py-2 text-sm text-red-500"
        >
          <div
            v-for="remark in getOrderRemarkItems(row, fulfillmentFilter)"
            :key="remark.key"
            class="break-words leading-6"
          >
            <span class="font-medium">{{ remark.label }}：</span>
            {{ remark.content }}
          </div>
        </div>
      </template>
      <template #actions="{ row }">
        <TableAction
          :actions="[
            {
              label: $t('common.detail'),
              type: 'link',
              icon: ACTION_ICON.VIEW,
              auth: ['trade:order:query'],
              onClick: handleDetail.bind(null, row),
            },
          ]"
          :drop-down-actions="[
            {
              label: '顺丰打单发货',
              type: 'link',
              auth: ['trade:logistics:sf-waybill:create', 'trade:order:update'],
              ifShow: () =>
                row.deliveryType === DeliveryTypeEnum.EXPRESS.type &&
                row.status === TradeOrderStatusEnum.UNDELIVERED.status &&
                !orderAfterSaleLabel(row.status, row.items),
              onClick: handleSfDelivery.bind(null, row),
            },
            reprintAction(row),
            {
              label: '手工发货',
              auth: ['trade:order:update'],
              type: 'link',
              ifShow: () =>
                row.deliveryType === DeliveryTypeEnum.EXPRESS.type &&
                row.status === TradeOrderStatusEnum.UNDELIVERED.status &&
                !orderAfterSaleLabel(row.status, row.items),
              onClick: handleDelivery.bind(null, row),
            },
            {
              label: '整单备注（内部）',
              auth: ['trade:order:update'],
              type: 'link',
              onClick: handleRemark.bind(null, row),
            },
          ]"
        />
      </template>
    </Grid>
  </Page>
</template>
