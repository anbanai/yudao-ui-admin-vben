<script lang="ts" setup>
import type { VxeTableGridOptions } from '#/adapter/vxe-table';
import type { MallDeliveryExpressApi } from '#/api/mall/trade/delivery/express';
import type { MallDeliveryPickUpStoreApi } from '#/api/mall/trade/delivery/pickUpStore';
import type { MallOrderApi } from '#/api/mall/trade/order';

import { onActivated, onDeactivated, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { confirm, Page, useVbenModal } from '@vben/common-ui';
import {
  DeliveryTypeEnum,
  DICT_TYPE,
  TradeOrderStatusEnum,
} from '@vben/constants';
import { useTabs } from '@vben/hooks';
import { fenToYuan, formatDateTime } from '@vben/utils';

import { Card, message, Tag } from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { getSimpleDeliveryExpressList } from '#/api/mall/trade/delivery/express';
import { getDeliveryPickUpStore } from '#/api/mall/trade/delivery/pickUpStore';
import {
  getExpressTrackList,
  getOrder,
  pickUpOrder,
  reopenAfterSale,
  retryWechatShipping,
} from '#/api/mall/trade/order';
import { useDescription } from '#/components/description';
import { DictTag } from '#/components/dict-tag';
import { TableAction } from '#/components/table-action';

import { orderAfterSaleLabel } from '../after-sale-status';
import AddressForm from '../modules/address-form.vue';
import CancelForm from '../modules/cancel-form.vue';
import DeliveryForm from '../modules/delivery-form.vue';
import PriceForm from '../modules/price-form.vue';
import RefundForm from '../modules/refund-form.vue';
import RemarkForm from '../modules/remark-form.vue';
import SfBatchDeliveryForm from '../modules/sf-batch-delivery-form.vue';
import { useOrderReprintAction } from '../reprint-action';
import {
  useDeliveryInfoSchema,
  useExpressTrackColumns,
  useOperateLogColumns,
  useOrderInfoSchema,
  useOrderPriceSchema,
  useOrderStatusSchema,
  useProductColumns,
} from './data';
import MerchantRemark from './merchant-remark.vue';
import Reshipments from './reshipments.vue';
import WechatShippingStatus from './wechat-shipping-status.vue';

defineOptions({ name: 'TradeOrderDetail' });

const reprintAction = useOrderReprintAction();
const route = useRoute();
const router = useRouter();
const tabs = useTabs();

const loading = ref(false);
const reopeningAfterSale = ref(false);
const retryingWechatShipping = ref(false);
const orderId = ref(0);
const order = ref<MallOrderApi.Order>({
  logs: [],
});
const deliveryExpressList = ref<MallDeliveryExpressApi.DeliveryExpress[]>([]);
const expressTrackList = ref<any[]>([]);
const pickUpStore = ref<
  MallDeliveryPickUpStoreApi.DeliveryPickUpStore | undefined
>();

const [OrderInfoDescriptions] = useDescription({
  title: '订单信息',
  bordered: false,
  column: 3,
  class: 'mx-4',
  schema: useOrderInfoSchema(),
});

const [OrderStatusDescriptions] = useDescription({
  title: '订单状态',
  bordered: false,
  column: 1,
  class: 'mx-4',
  schema: useOrderStatusSchema(),
});

const [OrderPriceDescriptions] = useDescription({
  title: '费用信息',
  bordered: false,
  column: 4,
  class: 'mx-4',
  schema: useOrderPriceSchema(),
});

const [DeliveryInfoDescriptions] = useDescription({
  title: '收货信息',
  bordered: false,
  column: 3,
  class: 'mx-4',
  schema: useDeliveryInfoSchema(
    (id) => deliveryExpressList.value.find((item) => item.id === id)?.name,
  ),
});

const [ProductGrid, productGridApi] = useVbenVxeGrid({
  gridOptions: {
    cellConfig: {
      height: 60,
    },
    columns: useProductColumns(),
    data: [],
    height: 'auto',
    border: true,
    pagerConfig: {
      enabled: false,
    },
    toolbarConfig: {
      refresh: true,
      search: true,
    },
  } as VxeTableGridOptions<MallOrderApi.OrderItem>,
});

const [ExpressTrackGrid, expressTrackGridApi] = useVbenVxeGrid({
  gridOptions: {
    columns: useExpressTrackColumns(),
    data: [],
    border: true,
    pagerConfig: {
      enabled: false,
    },
    toolbarConfig: {
      refresh: true,
      search: true,
    },
  } as VxeTableGridOptions,
});

const [OperateLogGrid, operateLogGridApi] = useVbenVxeGrid({
  gridOptions: {
    columns: useOperateLogColumns(),
    data: [],
    border: true,
    pagerConfig: {
      enabled: false,
    },
    toolbarConfig: {
      refresh: true,
      search: true,
    },
  } as VxeTableGridOptions,
});

const [DeliveryFormModal, deliveryFormModalApi] = useVbenModal({
  connectedComponent: DeliveryForm,
  destroyOnClose: true,
});

const [SfBatchDeliveryFormModal, sfBatchDeliveryFormModalApi] = useVbenModal({
  connectedComponent: SfBatchDeliveryForm,
  destroyOnClose: true,
});

const [RemarkFormModal, remarkFormModalApi] = useVbenModal({
  connectedComponent: RemarkForm,
  destroyOnClose: true,
});

const [AddressFormModal, addressFormModalApi] = useVbenModal({
  connectedComponent: AddressForm,
  destroyOnClose: true,
});

const [PriceFormModal, priceFormModalApi] = useVbenModal({
  connectedComponent: PriceForm,
  destroyOnClose: true,
});

const [CancelFormModal, cancelFormModalApi] = useVbenModal({
  connectedComponent: CancelForm,
  destroyOnClose: true,
});

const [RefundFormModal, refundFormModalApi] = useVbenModal({
  connectedComponent: RefundForm,
  destroyOnClose: true,
});

/** 获得详情 */
async function getDetail() {
  loading.value = true;
  try {
    const res = await getOrder(orderId.value);
    if (res === null) {
      message.error('交易订单不存在');
      handleBack();
      return;
    }
    order.value = res;
    productGridApi.setGridOptions({ data: res.items || [] });
    operateLogGridApi.setGridOptions({ data: res.logs || [] });

    // 如果配送方式为快递，则查询物流公司
    if (res.deliveryType === DeliveryTypeEnum.EXPRESS.type) {
      deliveryExpressList.value = await getSimpleDeliveryExpressList();
      if (res.logisticsId) {
        expressTrackList.value = await getExpressTrackList(res.id!);
        expressTrackGridApi.setGridOptions({
          data: expressTrackList.value || [],
        });
      }
    } else if (
      res.deliveryType === DeliveryTypeEnum.PICK_UP.type &&
      res.pickUpStoreId
    ) {
      pickUpStore.value = await getDeliveryPickUpStore(res.pickUpStoreId);
    }
  } finally {
    loading.value = false;
  }
}

/** 各种操作 */
const handleRemark = () => {
  remarkFormModalApi.setData(order.value).open();
};

function subOrderAfterSaleLabel(subOrder: MallOrderApi.OrderSub) {
  return orderAfterSaleLabel(
    subOrder.status,
    order.value.items?.filter((item) => item.subOrderId === subOrder.id),
  );
}

const handleDelivery = () => {
  deliveryFormModalApi.setData(order.value).open();
};

const handleSfDelivery = () => {
  sfBatchDeliveryFormModalApi.setData({ orders: [order.value] }).open();
};

const handleUpdateAddress = () => {
  addressFormModalApi.setData(order.value).open();
};

const handleUpdatePrice = () => {
  priceFormModalApi.setData(order.value).open();
};

const handleCancel = () => {
  cancelFormModalApi.setData(order.value).open();
};

const handleRefund = () => {
  refundFormModalApi.setData(order.value).open();
};

async function handleReopenAfterSale() {
  const id = order.value.id;
  if (!id || !order.value.canReopenAfterSale || reopeningAfterSale.value) {
    return;
  }
  reopeningAfterSale.value = true;
  try {
    await confirm(
      '确认重新开放整单售后？7 天内，客户可对所有商家符合条件的商品申请售后。此操作将记入订单日志。',
    );
    await reopenAfterSale(id);
    message.success('已重新开放整单售后，有效期 7 天');
    await getDetail();
  } finally {
    reopeningAfterSale.value = false;
  }
}

async function handleWechatShippingRetry(subOrderId?: number) {
  const id = order.value.id;
  if (id === undefined || retryingWechatShipping.value) {
    return;
  }
  retryingWechatShipping.value = true;
  try {
    const queued = await retryWechatShipping(id, subOrderId);
    if (queued) {
      message.success('已提交微信发货同步');
    }
    await getDetail();
  } finally {
    retryingWechatShipping.value = false;
  }
}

/** 核销 */
const handlePickUp = async () => {
  await confirm('确认核销订单吗？');
  const hideLoading = message.loading({
    content: '正在处理中...',
    duration: 0,
  });
  try {
    await pickUpOrder(order.value.id!);
    message.success('核销成功');
    await getDetail();
  } finally {
    hideLoading();
  }
};

/** 返回列表页 */
function handleBack() {
  tabs.closeCurrentTab();
  router.push({ name: 'TradeOrder' });
}

/** 初始化 */
onMounted(async () => {
  orderId.value = Number(route.params.id);
  await getDetail();
});
let returningToTab = false;
onDeactivated(() => {
  returningToTab = true;
});
onActivated(() => {
  if (returningToTab) {
    returningToTab = false;
    void getDetail();
  }
});
</script>

<template>
  <Page auto-content-height :title="order.no" :loading="loading">
    <template #extra>
      <TableAction
        :actions="[
          {
            label: '返回',
            type: 'default',
            icon: 'lucide:arrow-left',
            onClick: handleBack,
          },
          {
            label: '调整价格',
            auth: ['trade:order:update'],
            type: 'primary',
            onClick: handleUpdatePrice,
            ifShow: order.status === TradeOrderStatusEnum.UNPAID.status,
          },
          {
            label: '运营取消',
            type: 'default',
            auth: ['trade:order:update'],
            onClick: handleCancel,
            ifShow:
              order.status === TradeOrderStatusEnum.UNPAID.status ||
              order.status === TradeOrderStatusEnum.UNDELIVERED.status,
          },
          {
            label: '重新开放售后',
            icon: 'lucide:lock-keyhole-open',
            type: 'default',
            auth: ['trade:order:reopen-after-sale'],
            onClick: handleReopenAfterSale,
            ifShow: order.canReopenAfterSale === true,
            loading: reopeningAfterSale,
          },
          {
            label: '部分退款',
            type: 'default',
            auth: ['trade:order:refund'],
            onClick: handleRefund,
            ifShow:
              Boolean(order.payStatus) &&
              order.status !== TradeOrderStatusEnum.CANCELED.status &&
              (order.payPrice || 0) > (order.refundPrice || 0),
          },
          {
            label: '整单备注（内部）',
            auth: ['trade:order:update'],
            type: 'primary',
            onClick: handleRemark,
          },
          {
            label: '顺丰打单发货',
            type: 'primary',
            auth: ['trade:logistics:sf-waybill:create', 'trade:order:update'],
            onClick: handleSfDelivery,
            ifShow:
              order.status === TradeOrderStatusEnum.UNDELIVERED.status &&
              !orderAfterSaleLabel(order.status, order.items) &&
              order.deliveryType === DeliveryTypeEnum.EXPRESS.type,
          },
          reprintAction(order),
          {
            label: '手工发货',
            type: 'default',
            auth: ['trade:order:update'],
            onClick: handleDelivery,
            ifShow:
              order.status === TradeOrderStatusEnum.UNDELIVERED.status &&
              !orderAfterSaleLabel(order.status, order.items) &&
              order.deliveryType === DeliveryTypeEnum.EXPRESS.type,
          },
          {
            label: '修改地址',
            auth: ['trade:order:update'],
            type: 'primary',
            onClick: handleUpdateAddress,
            ifShow:
              order.status === TradeOrderStatusEnum.UNDELIVERED.status &&
              !orderAfterSaleLabel(order.status, order.items) &&
              order.deliveryType === DeliveryTypeEnum.EXPRESS.type,
          },
          {
            label: '核销',
            type: 'primary',
            onClick: handlePickUp,
            ifShow:
              order.status === TradeOrderStatusEnum.UNDELIVERED.status &&
              !orderAfterSaleLabel(order.status, order.items) &&
              order.deliveryType === DeliveryTypeEnum.PICK_UP.type,
          },
        ]"
      />
    </template>

    <!-- 各种操作的弹窗 -->
    <DeliveryFormModal @success="getDetail" />
    <SfBatchDeliveryFormModal @success="getDetail" />
    <RemarkFormModal @success="getDetail" />
    <AddressFormModal @success="getDetail" />
    <PriceFormModal @success="getDetail" />
    <CancelFormModal @success="getDetail" />
    <RefundFormModal @success="getDetail" />

    <!-- 订单信息 -->
    <div class="mb-4">
      <OrderInfoDescriptions :data="order" />
    </div>
    <!-- 订单状态 -->
    <div class="mb-4">
      <OrderStatusDescriptions :data="order" />
    </div>
    <Card
      v-if="order.wechatShipping"
      class="mb-4"
      size="small"
      title="微信发货同步"
    >
      <WechatShippingStatus :shipping="order.wechatShipping">
        <TableAction
          v-if="order.wechatShipping.retryable"
          :actions="[
            {
              label: '重试同步',
              auth: ['trade:order:update'],
              disabled: retryingWechatShipping,
              onClick: () => handleWechatShippingRetry(),
            },
          ]"
        />
      </WechatShippingStatus>
    </Card>
    <!-- 商家履约订单 -->
    <div v-if="order.subOrders?.length" class="mb-4">
      <Card size="small" title="商家履约订单">
        <div class="space-y-3">
          <div
            v-for="subOrder in order.subOrders"
            :key="subOrder.id"
            class="rounded border border-solid border-gray-200 p-3"
          >
            <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span class="font-medium">{{
                subOrder.merchantName || `商家 #${subOrder.merchantId}`
              }}</span>
              <span>子订单号：{{ subOrder.no || '-' }}</span>
              <span>状态：<span v-if="subOrderAfterSaleLabel(subOrder)">{{
                  subOrderAfterSaleLabel(subOrder)
                }}</span><DictTag
                  v-else
                  :type="DICT_TYPE.TRADE_ORDER_STATUS"
                  :value="subOrder.status"
              /></span>
              <span>商品数：{{ subOrder.productCount || 0 }}</span>
              <span>应付：{{ fenToYuan(subOrder.payPrice || 0) }} 元</span>
            </div>
            <div
              v-if="subOrder.buyerRemark?.trim()"
              class="mt-2 whitespace-pre-wrap break-all"
            >
              买家备注：{{ subOrder.buyerRemark }}
            </div>
            <MerchantRemark
              :order-id="order.id"
              :sub-order="subOrder"
              @success="getDetail"
            />
            <div class="mt-2 text-sm text-gray-500">
              <span>物流单号：{{ subOrder.logisticsNo || '-' }}</span>
              <span class="ml-4">发货时间：{{
                  formatDateTime(subOrder.deliveryTime) || '-'
                }}</span>
            </div>
            <WechatShippingStatus
              v-if="subOrder.wechatShipping"
              :shipping="subOrder.wechatShipping"
              class="mt-2"
            >
              <TableAction
                v-if="subOrder.wechatShipping.retryable && subOrder.id"
                :actions="[
                  {
                    label: '重试同步',
                    auth: ['trade:order:update'],
                    disabled: retryingWechatShipping,
                    onClick: () => handleWechatShippingRetry(subOrder.id),
                  },
                ]"
              />
            </WechatShippingStatus>
          </div>
        </div>
      </Card>
    </div>
    <!-- 商品信息 -->
    <div class="mb-4">
      <ProductGrid table-title="商品信息">
        <template #spuName="{ row }">
          <div class="flex flex-1 flex-col items-start gap-1 text-left">
            <span class="text-sm">{{ row.spuName }}</span>
            <div class="flex flex-wrap gap-1">
              <Tag
                v-for="property in row.properties"
                :key="property.propertyId!"
                size="small"
              >
                {{ property.propertyName }}: {{ property.valueName }}
              </Tag>
            </div>
          </div>
        </template>
      </ProductGrid>
    </div>
    <!-- 费用信息 -->
    <div class="mb-4">
      <OrderPriceDescriptions :data="order" />
    </div>
    <!-- 收货信息 -->
    <div class="mb-4">
      <DeliveryInfoDescriptions :data="order" />
    </div>
    <Reshipments
      :order="order"
      :carriers="deliveryExpressList"
      @success="getDetail"
    />
    <!-- 物流详情 -->
    <div v-if="expressTrackList.length > 0" class="mb-4">
      <ExpressTrackGrid table-title="物流详情" />
    </div>
    <!-- 操作日志 -->
    <div>
      <OperateLogGrid table-title="操作日志">
        <template #userType="{ row }">
          <Tag v-if="row.userType === 0" color="default"> 系统 </Tag>
          <DictTag v-else :type="DICT_TYPE.USER_TYPE" :value="row.userType" />
        </template>
      </OperateLogGrid>
    </div>
  </Page>
</template>
