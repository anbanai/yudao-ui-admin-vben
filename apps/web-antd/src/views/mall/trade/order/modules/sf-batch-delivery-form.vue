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
const devices = ref<MallSfLogisticsApi.PrintDeviceOption[]>([]);
const deviceId = ref<number>();
const results = ref<MallSfLogisticsApi.Waybill[]>([]);

const summary = computed(() => summarizeBatchResults(results.value));
const displayResults = computed(() =>
  results.value.map((result) => ({
    ...result,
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
  { title: '结果', key: 'result' },
  { title: '运单号', dataIndex: 'waybillNo', key: 'waybillNo' },
  { title: '说明', key: 'message' },
];

function openWaybillManagement() {
  push({ name: 'TradeSfLogisticsWaybills' });
}

const [Modal, modalApi] = useVbenModal({
  confirmText: '确认打印',
  async onConfirm() {
    if (results.value.length > 0) return;
    const orderIds = orders.value
      .map((order) => order.id)
      .filter((id): id is number => id !== undefined);
    if (!isBatchSizeValid(orderIds.length)) {
      message.warning('请选择 1 至 100 个待发货快递订单');
      return;
    }
    modalApi.lock();
    try {
      results.value =
        orderIds.length === 1
          ? await createOrderSfWaybills({
              orderId: orderIds[0]!,
              deviceId: deviceId.value,
            })
          : await batchCreateSfWaybills({ orderIds, deviceId: deviceId.value });
      emit('success');
      if (summary.value.failed === 0) {
        message.success('运单已进入 PrintBridge 打印队列');
      } else {
        message.warning(
          `${summary.value.failed} 个履约单处理失败，请到运单管理查看`,
        );
      }
    } finally {
      modalApi.unlock();
    }
  },
  async onOpenChange(open) {
    if (!open) {
      orders.value = [];
      results.value = [];
      return;
    }
    const data = modalApi.getData() as { orders?: MallOrderApi.Order[] };
    deviceId.value = undefined;
    devices.value = [];
    orders.value = data?.orders ?? [];
    devices.value = await getPrintDeviceOptions().catch(() => []);
  },
});
</script>

<template>
  <Modal
    :title="orders.length === 1 ? '顺丰打单发货' : '批量顺丰打单发货'"
    :show-confirm-button="results.length === 0"
    class="w-[900px]"
  >
    <Descriptions :column="1" bordered size="small">
      <Descriptions.Item label="订单数量">
        {{ orders.length }} 单
      </Descriptions.Item>
      <Descriptions.Item label="订单范围">
        <template v-if="orders.length === 1">{{ orders[0]?.no }}</template>
        <template v-else>当前列表页选中的待发货快递订单</template>
      </Descriptions.Item>
      <Descriptions.Item v-if="results.length === 0" label="打印工作站">
        <Select
          v-model:value="deviceId"
          allow-clear
          class="w-full"
          placeholder="自动选择在线工作站"
          :field-names="{ label: 'name', value: 'id' }"
          :options="devices"
        />
      </Descriptions.Item>
    </Descriptions>

    <Result
      v-if="results.length === 0"
      status="info"
      title="确认后将为所有待发货履约单自动取号并加入打印队列"
      sub-title="系统按每个履约子单所属商家的寄件设置和 PrintBridge 默认打印机创建运单，打印成功后自动确认发货。"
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
            <Tag v-else color="red">{{ record.status || 'FAILED' }}</Tag>
          </template>
          <template v-else-if="column.key === 'message'">
            {{
              isPrintTaskQueued(record.printStatus)
                ? ''
                : getPrintTaskErrorMessage(record.status, record.errorMessage)
            }}
          </template>
        </template>
      </Table>
    </template>
  </Modal>
</template>
