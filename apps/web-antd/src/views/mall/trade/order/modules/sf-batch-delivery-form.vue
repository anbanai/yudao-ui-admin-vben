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
import { isBatchSizeValid, summarizeBatchResults } from '../batch-shipping';

const emit = defineEmits(['success']);
const { push } = useRouter();
const orders = ref<MallOrderApi.Order[]>([]);
const retrying = ref(false);
const printing = ref(false);
const submitted = ref(false);
const devices = ref<MallSfLogisticsApi.PrintDeviceOption[]>([]);
const legacyDeviceId = ref<number>();
const canChooseLegacyDevice = computed(
  () =>
    orders.value.length > 0 &&
    orders.value.every((order) => {
      const pending = order.subOrders?.filter((item) => item.status === 10);
      return !!pending?.length && pending.every((item) => !item.shippingCardId);
    }),
);
const legacyOverride = computed(() =>
  canChooseLegacyDevice.value && legacyDeviceId.value
    ? { deviceId: legacyDeviceId.value }
    : {},
);
function deviceLabel(id?: number) {
  if (!id) return '自动选择工作站';
  return (
    devices.value.find((device) => device.id === id)?.name || `工作站 #${id}`
  );
}
const parcelColumns = [
  { title: '月结卡名称', dataIndex: 'shippingCardName' },
  { title: '发货城市', dataIndex: 'senderCity' },
  { title: '打印工作站', dataIndex: 'workstation' },
];
const results = ref<MallSfLogisticsApi.Waybill[]>([]);

const summary = computed(() => summarizeBatchResults(results.value));
const displayResults = computed(() =>
  results.value.map((result) => ({
    ...result,
    workstation: deviceLabel(result.deviceId ?? result.defaultDeviceId),
    orderNo:
      result.orderNo ||
      orders.value.find((order) => order.id === result.orderId)?.no ||
      String(result.orderId),
  })),
);
const resultColumns = [
  { title: '订单号', dataIndex: 'orderNo', key: 'orderNo' },
  { title: '商家', dataIndex: 'merchantName', key: 'merchantName' },
  {
    title: '月结卡',
    dataIndex: 'merchantMonthlyCardMasked',
    key: 'merchantMonthlyCardMasked',
  },
  ...parcelColumns,
  { title: '结果', key: 'result' },
  { title: '运单号', dataIndex: 'waybillNo', key: 'waybillNo' },
  { title: '说明', key: 'message' },
];
const previewColumns = [
  { title: '订单号', dataIndex: 'orderNo', key: 'orderNo' },
  { title: '商家', dataIndex: 'merchantName', key: 'merchantName' },
  { title: '履约单号', dataIndex: 'subOrderNo', key: 'subOrderNo' },
  ...parcelColumns,
];
const previewRows = computed(() =>
  orders.value.flatMap((order) => {
    const subOrders = (order.subOrders || []).filter(
      (item) => item.status === 10,
    );
    if (subOrders.length === 0) {
      return [
        {
          key: `${order.id}-none`,
          orderNo: order.no || order.id,
          merchantName: '-',
          subOrderNo: '-',
          shippingCardName: '—',
          senderCity: '—',
          workstation: '—',
        },
      ];
    }
    return subOrders.map((subOrder) => ({
      key: `${order.id}-${subOrder.id}`,
      orderNo: order.no || order.id,
      merchantName: subOrder.merchantName || '-',
      subOrderNo: subOrder.no || subOrder.id,
      shippingCardName: subOrder.shippingCardName || '原寄件配置',
      senderCity: subOrder.senderCity || '—',
      workstation: subOrder.shippingCardId
        ? '月结卡当前默认工作站'
        : deviceLabel(subOrder.defaultDeviceId),
    }));
  }),
);

async function retryRow(orderId: number, subOrderId?: number) {
  if (!subOrderId || retrying.value) return;
  retrying.value = true;
  try {
    const result = await createSfWaybill({
      orderId,
      subOrderId,
      ...legacyOverride.value,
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
    const orderIds = orders.value
      .map((order) => order.id)
      .filter((id): id is number => id !== undefined);
    if (!isBatchSizeValid(orderIds.length)) {
      message.warning('请选择 1 至 100 个待发货快递订单');
      return;
    }
    printing.value = true;
    modalApi.lock();
    try {
      results.value =
        orderIds.length === 1
          ? await createOrderSfWaybills({
              orderId: orderIds[0]!,
              ...legacyOverride.value,
            })
          : await batchCreateSfWaybills({ orderIds, ...legacyOverride.value });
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
    const data = modalApi.getData() as { orders?: MallOrderApi.Order[] };
    legacyDeviceId.value = undefined;
    devices.value = [];
    results.value = [];
    submitted.value = false;
    printing.value = false;
    orders.value = data?.orders ?? [];
    devices.value = await getPrintDeviceOptions().catch(() => []);
  },
});
</script>

<template>
  <Modal
    :title="orders.length === 1 ? '顺丰打单发货' : '批量顺丰打单发货'"
    :show-confirm-button="!submitted"
    :confirm-disabled="printing"
    class="w-[900px]"
  >
    <Descriptions :column="1" bordered size="small">
      <Descriptions.Item label="订单数量">
        {{ orders.length }} 单
      </Descriptions.Item>
      <Descriptions.Item label="订单范围">
        <div v-for="order in orders" :key="order.id">
          {{ order.no || order.id }}
          <span
            v-for="sub in (order.subOrders || []).filter(
              (item) => item.status === 10,
            )"
            :key="sub.id"
            class="ml-2"
          >
            {{ sub.merchantName }} · {{ sub.no }}
          </span>
        </div>
      </Descriptions.Item>
      <Descriptions.Item
        v-if="!submitted && canChooseLegacyDevice"
        label="旧版履约单打印工作站"
      >
        <Select
          v-model:value="legacyDeviceId"
          allow-clear
          class="w-full"
          placeholder="自动选择在线工作站"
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
      v-if="!submitted"
      status="info"
      title="确认后将为所有待发货履约单自动取号并加入打印队列"
      sub-title="系统按各履约单的寄件月结卡和打印工作站创建运单，打印成功后自动确认发货。"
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
              {{ record.printStatus || record.status || 'FAILED' }}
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
