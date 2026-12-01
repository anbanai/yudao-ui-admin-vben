<script lang="ts" setup>
import type { MallSfLogisticsApi } from '#/api/mall/trade/logistics/sf';
import type { MallOrderApi } from '#/api/mall/trade/order';

import { computed, ref } from 'vue';

import { useVbenModal } from '@vben/common-ui';

import {
  Alert,
  Descriptions,
  Form,
  message,
  Result,
  Select,
  Tag,
} from 'ant-design-vue';

import {
  createSfWaybill,
  getMerchantSfConfig,
  getSfDelegateMerchants,
} from '#/api/mall/trade/logistics/sf';

import {
  getPrintTaskErrorMessage,
  isPrintTaskQueued,
} from '../../logistics/sf/delivery-status';
import { shippableSubOrders } from '../after-sale-status';

const emit = defineEmits(['success']);
const order = ref<MallOrderApi.Order>();
const subOrderId = ref<number>();
const merchantCardMessage = ref('');
let cardRequest = 0;
const shippingMerchantId = ref<number>();
const delegates = ref<Record<string, string>>({});
const delegateError = ref(false);
let delegateRequest = 0;

async function loadDelegates() {
  const request = ++delegateRequest;
  try {
    const merchants = await getSfDelegateMerchants();
    if (request === delegateRequest) delegates.value = merchants;
  } catch {
    if (request === delegateRequest) delegateError.value = true;
  }
}
const selectedSubOrder = computed(() =>
  order.value?.subOrders?.find((item) => item.id === subOrderId.value),
);
const result = ref<MallSfLogisticsApi.Waybill>();

const subOrderOptions = computed(() =>
  shippableSubOrders(order.value)
    .filter((item) => item.id !== undefined)
    .map((item) => ({
      label: `${item.merchantName || `商家 #${item.merchantId}`} · ${item.no || item.id}`,
      value: item.id,
    })),
);

const shippingOptions = computed(() => {
  const owner = selectedSubOrder.value;
  if (!owner?.merchantId) return [];
  return [
    {
      value: owner.merchantId,
      label: `${owner.merchantName || '履约商家'}（自发）`,
    },
    ...Object.entries(delegates.value)
      .filter(([id]) => Number(id) !== owner.merchantId)
      .map(([id, label]) => ({ value: Number(id), label })),
  ];
});

async function loadMerchantCard(merchantId?: number) {
  const request = ++cardRequest;
  if (!merchantId) {
    merchantCardMessage.value = '';
    return;
  }
  merchantCardMessage.value = '查询中…';
  try {
    const config = await getMerchantSfConfig(merchantId);
    if (request === cardRequest) {
      merchantCardMessage.value =
        config.monthlyCardMasked ||
        '未配置。请用所选寄件商家账号登录「商家入口」，在「商家工作台 → 顺丰发货设置 → 发货设置」填写顺丰月结卡号并保存。';
    }
  } catch {
    if (request === cardRequest) {
      merchantCardMessage.value = '查询失败，请重新打开打单窗口查看。';
    }
  }
}

function handleShippingChange(value: unknown) {
  result.value = undefined;
  shippingMerchantId.value = Number(value);
  void loadMerchantCard(shippingMerchantId.value);
}

function handleSubOrderChange(value: unknown) {
  result.value = undefined;
  subOrderId.value = Number(value);
  shippingMerchantId.value = selectedSubOrder.value?.merchantId;
  void loadMerchantCard(shippingMerchantId.value);
}

const [Modal, modalApi] = useVbenModal({
  confirmText: '创建顺丰运单',
  async onConfirm() {
    if (!order.value?.id || !subOrderId.value || !shippingMerchantId.value)
      return;
    modalApi.lock();
    try {
      result.value = await createSfWaybill({
        orderId: order.value.id,
        subOrderId: subOrderId.value,
        sfDelegateMerchantId:
          shippingMerchantId.value === selectedSubOrder.value?.merchantId
            ? undefined
            : shippingMerchantId.value,
      });
      if (isPrintTaskQueued(result.value.printStatus)) {
        message.success('顺丰运单和打印任务已创建，等待 PrintBridge 拉取');
        emit('success');
        await modalApi.close();
      }
    } finally {
      modalApi.unlock();
    }
  },
  async onOpenChange(open) {
    if (!open) {
      order.value = undefined;
      subOrderId.value = undefined;
      shippingMerchantId.value = undefined;
      delegates.value = {};
      delegateError.value = false;
      delegateRequest++;
      cardRequest++;
      merchantCardMessage.value = '';
      result.value = undefined;
      return;
    }
    order.value = modalApi.getData() as MallOrderApi.Order;
    subOrderId.value = subOrderOptions.value[0]?.value;
    shippingMerchantId.value = selectedSubOrder.value?.merchantId;
    await Promise.all([
      loadMerchantCard(shippingMerchantId.value),
      loadDelegates(),
    ]);
  },
});
</script>

<template>
  <Modal title="顺丰打单发货" class="w-[560px]">
    <Descriptions v-if="order" :column="1" bordered size="small">
      <Descriptions.Item label="订单号">{{ order.no }}</Descriptions.Item>
      <Descriptions.Item label="收件人">
        {{ order.receiverName }} {{ order.receiverMobile }}
      </Descriptions.Item>
      <Descriptions.Item label="收货地址">
        {{ order.receiverAreaName }}{{ order.receiverDetailAddress }}
      </Descriptions.Item>
    </Descriptions>
    <Form class="mt-4" layout="vertical">
      <div class="grid grid-cols-2 gap-4">
        <Form.Item label="商家履约单" required>
          <Select
            v-model:value="subOrderId"
            :options="subOrderOptions"
            @change="handleSubOrderChange"
          />
        </Form.Item>
        <Form.Item label="寄件店铺" required>
          <Select
            :value="shippingMerchantId"
            :options="shippingOptions"
            show-search
            option-filter-prop="label"
            @change="handleShippingChange"
          />
        </Form.Item>
      </div>
      <div v-if="delegateError">代发店铺列表加载失败，请重新打开打单窗口。</div>
      <div
        v-if="
          shippingMerchantId &&
          shippingMerchantId !== selectedSubOrder?.merchantId
        "
      >
        运费计入所选店铺的月结卡，使用该店的发件地址和默认打印机。
      </div>
      <div v-if="merchantCardMessage" class="text-sm text-gray-500">
        商家月结卡：{{ merchantCardMessage }}
      </div>
    </Form>
    <Alert
      v-if="!result"
      type="info"
      show-icon
      message="设备回报打印成功后，系统会自动确认所选履约单发货。"
    />
    <Result
      v-else-if="isPrintTaskQueued(result.printStatus)"
      status="success"
      title="打印任务已创建"
    >
      <template #extra>
        <Tag color="blue">{{ result.waybillNo }}</Tag>
      </template>
    </Result>
    <Alert
      v-else
      type="error"
      show-icon
      :message="
        getPrintTaskErrorMessage(result.printStatus, result.errorMessage)
      "
    />
  </Modal>
</template>
