<script lang="ts" setup>
import type { MallSfLogisticsApi } from '#/api/mall/trade/logistics/sf';
import type { MallOrderApi } from '#/api/mall/trade/order';

import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import { useVbenModal } from '@vben/common-ui';

import {
  Button,
  Descriptions,
  message,
  Result,
  Select,
  Table,
  Tag,
} from 'ant-design-vue';

import {
  batchCreateSfWaybills,
  createOrderSfWaybills,
  createSfWaybill,
  getPrintDeviceOptions,
} from '#/api/mall/trade/logistics/sf';

import {
  getPrintTaskErrorMessage,
  isPrintTaskQueued,
} from '../../logistics/sf/delivery-status';
import { sfShippingProductName } from '../../logistics/sf/product';
import {
  getSfDeliverySubOrders,
  isBatchSizeValid,
  summarizeBatchResults,
} from '../batch-shipping';

const emit = defineEmits(['success']);
const { push } = useRouter();
const orders = ref<MallOrderApi.Order[]>([]);
const fulfillmentFilter = ref<MallOrderApi.FulfillmentFilter>({});
const retrying = ref(false);
const printing = ref(false);
const submitted = ref(false);
const devices = ref<MallSfLogisticsApi.PrintDeviceOption[]>([]);
const selectedDeviceId = ref<number>();
const selectedShippingCardId = ref<number>();
const shippingProfiles = computed(() => {
  const profiles = new Map<number, { id: number; name: string }>();
  for (const order of orders.value) {
    for (const subOrder of getSfDeliverySubOrders(order, {
      merchantId: fulfillmentFilter.value.merchantId,
    })) {
      if (
        subOrder.merchantId !== fulfillmentFilter.value.merchantId ||
        subOrder.shippingCardId === null ||
        subOrder.shippingCardId === undefined
      ) {
        continue;
      }
      const id = subOrder.shippingCardId;
      const merchant = subOrder.merchantName || `商家 #${subOrder.merchantId}`;
      const profile = subOrder.shippingCardName || `发货档案 #${id}`;
      const location = subOrder.senderCity ? `（${subOrder.senderCity}）` : '';
      profiles.set(id, { id, name: `${merchant} - ${profile}${location}` });
    }
  }
  return [...profiles.values()];
});
const scopedFilter = computed(() => ({
  merchantId: fulfillmentFilter.value.merchantId,
  shippingCardId: selectedShippingCardId.value,
}));
const scopedOrders = computed(() =>
  orders.value.filter(
    (order) => getSfDeliverySubOrders(order, scopedFilter.value).length > 0,
  ),
);
function deviceLabel(id?: number) {
  if (!id) return '请选择打印工作站';
  return (
    devices.value.find((device) => device.id === id)?.name ||
    `PrintStation-${id}`
  );
}
const parcelColumns = [
  { title: '发货城市', dataIndex: 'senderCity' },
  { title: '打印工作站', dataIndex: 'workstation' },
];
const results = ref<MallSfLogisticsApi.Waybill[]>([]);

const summary = computed(() => summarizeBatchResults(results.value));
const displayResults = computed(() =>
  results.value.map((result) => ({
    ...result,
    productName: sfShippingProductName(result.serviceCode),
    workstation: deviceLabel(result.deviceId ?? selectedDeviceId.value),
    profileName: `${result.merchantName || '商家'} - ${result.shippingCardName || `发货档案 #${result.shippingCardId ?? ''}`}`,
    orderNo:
      result.orderNo ||
      orders.value.find((order) => order.id === result.orderId)?.no ||
      String(result.orderId),
  })),
);
const resultColumns = [
  { title: '订单号', dataIndex: 'orderNo', key: 'orderNo' },
  { title: '商家 - 发货档案', dataIndex: 'profileName', key: 'profileName' },
  ...parcelColumns,
  { title: '下单产品', dataIndex: 'productName', key: 'productName' },
  { title: '结果', key: 'result' },
  { title: '运单号', dataIndex: 'waybillNo', key: 'waybillNo' },
  { title: '说明', key: 'message' },
];
const previewColumns = [
  { title: '订单号', dataIndex: 'orderNo', key: 'orderNo' },
  { title: '商家 - 发货档案', dataIndex: 'profileName', key: 'profileName' },
  { title: '履约单号', dataIndex: 'subOrderNo', key: 'subOrderNo' },
  { title: '本商家商品', dataIndex: 'products', key: 'products' },
  ...parcelColumns,
];
const previewRows = computed(() =>
  scopedOrders.value.flatMap((order) => {
    const subOrders = getSfDeliverySubOrders(order, scopedFilter.value);
    return subOrders.map((subOrder) => ({
      key: `${order.id}-${subOrder.id}`,
      orderNo: order.no || order.id,
      merchantName: subOrder.merchantName || '-',
      subOrderNo: subOrder.no || subOrder.id,
      products: (order.items || [])
        .filter((item) => item.subOrderId === subOrder.id)
        .map((item) => `${item.spuName || '商品'} × ${item.count || 0}`)
        .join('、'),
      profileName: `${subOrder.merchantName || '商家'} - ${subOrder.shippingCardName || `发货档案 #${subOrder.shippingCardId}`}`,
      senderCity: subOrder.senderCity || '—',
      workstation: deviceLabel(selectedDeviceId.value),
    }));
  }),
);

async function retryRow(orderId: number, subOrderId?: number) {
  if (!subOrderId || retrying.value) return;
  if (!selectedDeviceId.value) {
    message.warning('请选择在线打印工作站');
    return;
  }
  retrying.value = true;
  try {
    const result = await createSfWaybill({
      orderId,
      subOrderId,
      deviceId: selectedDeviceId.value,
    });
    results.value = results.value.map((item) =>
      item.orderId === orderId && item.subOrderId === subOrderId
        ? result
        : item,
    );
    emit('success');
  } finally {
    retrying.value = false;
  }
}

function openWaybillManagement() {
  push({ name: 'TradeSfLogisticsWaybills' });
}

const [Modal, modalApi] = useVbenModal({
  confirmText: '确认打印',
  async onConfirm() {
    if (printing.value || submitted.value) return;
    const shippingCardId = selectedShippingCardId.value;
    if (shippingCardId === undefined) {
      message.warning('请选择要发货的商家档案');
      return;
    }
    const orderIds = scopedOrders.value
      .map((order) => order.id)
      .filter((id): id is number => id !== undefined);
    if (!isBatchSizeValid(orderIds.length)) {
      message.warning('请选择 1 至 100 个待发货快递订单');
      return;
    }
    const merchantId = fulfillmentFilter.value.merchantId;
    if (merchantId === undefined) {
      message.warning('请选择商家发货档案，不能整单打单');
      return;
    }
    if (!selectedDeviceId.value) {
      message.warning('请选择在线打印工作站');
      return;
    }
    printing.value = true;
    modalApi.lock();
    try {
      results.value =
        orderIds.length === 1
          ? await createOrderSfWaybills({
              orderId: orderIds[0]!,
              deviceId: selectedDeviceId.value,
              merchantId,
              shippingCardId,
            })
          : await batchCreateSfWaybills({
              orderIds,
              deviceId: selectedDeviceId.value,
              merchantId,
              shippingCardId,
            });
      submitted.value = true;
      emit('success');
      if (summary.value.failed === 0) {
        message.success('运单已进入 PrintBridge 打印队列');
      } else {
        message.warning(
          `${summary.value.failed} 个履约单处理失败，请到运单管理查看`,
        );
      }
    } finally {
      printing.value = false;
      modalApi.unlock();
    }
  },
  async onOpenChange(open) {
    if (!open) {
      orders.value = [];
      results.value = [];
      submitted.value = false;
      printing.value = false;
      return;
    }
    const data = modalApi.getData() as {
      fulfillmentFilter?: MallOrderApi.FulfillmentFilter;
      orders?: MallOrderApi.Order[];
    };
    fulfillmentFilter.value = data?.fulfillmentFilter ?? {};
    selectedShippingCardId.value = fulfillmentFilter.value.shippingCardId;
    selectedDeviceId.value = undefined;
    devices.value = [];
    results.value = [];
    submitted.value = false;
    printing.value = false;
    orders.value = [];
    if (fulfillmentFilter.value.merchantId === undefined) {
      message.warning('请先在订单列表选择履约商家');
      return;
    }
    orders.value = data?.orders ?? [];
    if (
      selectedShippingCardId.value === undefined &&
      shippingProfiles.value.length === 1
    ) {
      selectedShippingCardId.value = shippingProfiles.value[0]?.id;
    }
    devices.value = await getPrintDeviceOptions().catch(() => []);
  },
});
</script>

<template>
  <Modal
    :title="
      orders.length === 1 ? '按商家发货档案打单' : '按商家发货档案批量打单'
    "
    :show-confirm-button="!submitted"
    :confirm-disabled="printing"
    class="w-[900px]"
  >
    <Descriptions :column="1" bordered size="small">
      <Descriptions.Item label="订单数量">
        {{ scopedOrders.length }} 单
      </Descriptions.Item>
      <Descriptions.Item label="订单范围">
        <div v-for="order in scopedOrders" :key="order.id">
          {{ order.no || order.id }}
          <span
            v-for="sub in getSfDeliverySubOrders(order, scopedFilter)"
            :key="sub.id"
            class="ml-2"
          >
            {{ sub.merchantName }} · {{ sub.no }}
          </span>
        </div>
      </Descriptions.Item>
      <Descriptions.Item label="发货档案">
        <Select
          v-model:value="selectedShippingCardId"
          allow-clear
          class="w-full"
          placeholder="请选择商家 - 发货档案"
          :field-names="{ label: 'name', value: 'id' }"
          :options="shippingProfiles"
        />
      </Descriptions.Item>
      <Descriptions.Item label="打印工作站">
        <Select
          v-model:value="selectedDeviceId"
          allow-clear
          class="w-full"
          placeholder="请选择在线打印工作站"
          :field-names="{ label: 'name', value: 'id' }"
          :options="devices"
        />
      </Descriptions.Item>
    </Descriptions>

    <Table
      v-if="!submitted"
      class="mt-4"
      :columns="previewColumns"
      :data-source="previewRows"
      :pagination="false"
      :row-key="(record) => record.key"
      size="small"
    />

    <Result
      v-if="!submitted && shippingProfiles.length === 0"
      status="warning"
      title="所选订单没有可用的发货档案"
      sub-title="请检查订单商品绑定的商家发货档案；未选择有效档案时不会创建运单。"
    />
    <Result
      v-else-if="!submitted"
      status="info"
      title="只为当前商家发货档案对应的待发货履约单取号并加入打印队列"
      sub-title="订单中的发货档案已固化发货地、月结卡和寄件信息；打印成功后仅推进该档案对应的履约单。"
    />
    <template v-else>
      <div class="mb-3 flex flex-wrap items-center gap-2">
        <Tag color="green">新任务 {{ summary.queued }}</Tag>
        <Tag color="blue">已有打印任务 {{ summary.reused }}</Tag>
        <Tag v-if="summary.failed" color="red">失败 {{ summary.failed }}</Tag>
        <Button
          v-if="summary.failed"
          type="link"
          @click="openWaybillManagement"
        >
          打开运单管理
        </Button>
      </div>
      <Table
        :columns="resultColumns"
        :data-source="displayResults"
        :pagination="false"
        :row-key="
          (record) => `${record.orderId}-${record.subOrderId ?? 'none'}`
        "
        size="small"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'result'">
            <Tag
              v-if="isPrintTaskQueued(record.printStatus)"
              :color="record.reused ? 'blue' : 'green'"
            >
              {{ record.reused ? '已有打印任务' : '已进入打印队列' }}
            </Tag>
            <Tag v-else-if="record.printStatus === 'SUCCESS'" color="green">
              已打印
            </Tag>
            <Tag v-else color="red">
              {{ '失败' }}
            </Tag>
          </template>
          <template v-else-if="column.key === 'message'">
            {{
              isPrintTaskQueued(record.printStatus) ||
              record.printStatus === 'SUCCESS'
                ? ''
                : getPrintTaskErrorMessage(
                    record.printStatus || record.status,
                    record.errorMessage,
                  )
            }}
            <Button
              v-if="
                record.subOrderId &&
                (record.printStatus === 'FAILED' || record.status === 'FAILED')
              "
              type="link"
              :disabled="retrying"
              @click="retryRow(record.orderId, record.subOrderId)"
            >
              重试此履约单
            </Button>
          </template>
        </template>
      </Table>
    </template>
  </Modal>
</template>
