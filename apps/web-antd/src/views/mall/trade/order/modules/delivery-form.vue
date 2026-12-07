<script lang="ts" setup>
import type { MallOrderApi } from '#/api/mall/trade/order';

import { ref } from 'vue';

import { useVbenModal } from '@vben/common-ui';

import { Alert, Select } from 'ant-design-vue';

import { useVbenForm } from '#/adapter/form';
import { deliveryOrder } from '#/api/mall/trade/order';
import { withOperationFeedback } from '#/utils/operation-feedback';

import { shippableSubOrders } from '../after-sale-status';
import { useDeliveryFormSchema } from '../data';

const emit = defineEmits(['success']);

const subOrders = ref<MallOrderApi.OrderSub[]>([]);
const subOrderId = ref<number>();
const hasSubOrders = ref(false);

const formData = ref({
  id: 0,
  expressType: 'express',
  logisticsId: undefined,
  logisticsNo: '',
});

const [Form, formApi] = useVbenForm({
  commonConfig: {
    componentProps: {
      class: 'w-full',
    },
    formItemClass: 'col-span-2',
    labelWidth: 120,
  },
  layout: 'horizontal',
  schema: useDeliveryFormSchema(),
  showDefaultActions: false,
});

const [Modal, modalApi] = useVbenModal({
  async onConfirm() {
    const { valid } = await formApi.validate();
    if (!valid) {
      return;
    }
    modalApi.lock();
    // 提交表单
    const data = await formApi.getValues();
    data.subOrderId = subOrderId.value;
    if (data.expressType === 'none') {
      // 无需发货的情况
      data.logisticsId = 0;
      data.logisticsNo = '';
    }
    try {
      await withOperationFeedback(async () => {
        await deliveryOrder(data as MallOrderApi.OrderUpdateDeliveryReqVO);
        await modalApi.close();
        emit('success');
      });
    } finally {
      modalApi.unlock();
    }
  },
  async onOpenChange(isOpen: boolean) {
    if (!isOpen) {
      return;
    }
    // 加载数据
    const data = modalApi.getData() as MallOrderApi.Order;
    if (!data || !data.id) {
      return;
    }
    modalApi.lock();
    try {
      hasSubOrders.value = Boolean(data.subOrders?.length);
      subOrders.value = shippableSubOrders(data);
      subOrderId.value = subOrders.value[0]?.id;
      modalApi.setState({
        confirmDisabled: hasSubOrders.value && !subOrderId.value,
      });
      formData.value = { ...data } as any;
      formData.value.expressType = data.logisticsId === 0 ? 'none' : 'express';
      // 设置到 values
      await formApi.setValues(formData.value);
    } finally {
      modalApi.unlock();
    }
  },
});
</script>

<template>
  <Modal title="发货" class="w-1/3">
    <Alert
      class="mx-4 mb-4"
      message="顺丰请使用“顺丰打单发货”，运单需通过顺丰接口创建并自动打印。"
      type="info"
      show-icon
    />
    <label v-if="hasSubOrders" class="mx-4 mb-4 block">
      履约订单
      <Select
        v-model:value="subOrderId"
        class="w-full"
        :options="
          subOrders.map((sub) => ({
            label: `${sub.merchantName} · ${sub.no}`,
            value: sub.id,
          }))
        "
      />
    </label>
    <Form class="mx-4" />
  </Modal>
</template>
