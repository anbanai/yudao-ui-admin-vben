<script lang="ts" setup>
import type { MallOrderApi } from '#/api/mall/trade/order';

import { ref } from 'vue';

import { useVbenModal } from '@vben/common-ui';

import { useVbenForm } from '#/adapter/form';
import { updateOrderRemark } from '#/api/mall/trade/order';
import { withOperationFeedback } from '#/utils/operation-feedback';

import { useRemarkFormSchema } from '../data';

const emit = defineEmits(['success']);

const formData = ref<MallOrderApi.OrderUpdateDeliveryReqVO>();

const [Form, formApi] = useVbenForm({
  commonConfig: {
    componentProps: {
      class: 'w-full',
    },
    formItemClass: 'col-span-2',
    labelWidth: 120,
  },
  layout: 'horizontal',
  schema: useRemarkFormSchema(),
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
    const data =
      (await formApi.getValues()) as MallOrderApi.OrderUpdateRemarkReqVO;
    try {
      await withOperationFeedback(async () => {
        await updateOrderRemark(data);
        await modalApi.close();
        emit('success');
      });
    } finally {
      modalApi.unlock();
    }
  },
  async onOpenChange(isOpen: boolean) {
    if (!isOpen) {
      formData.value = undefined;
      return;
    }
    // 加载数据
    const data = modalApi.getData() as MallOrderApi.Order;
    if (!data || !data.id) {
      return;
    }
    modalApi.lock();
    try {
      // 设置到 values
      await formApi.setValues({
        id: data.id,
        remark: data.remark || '',
      });
    } finally {
      modalApi.unlock();
    }
  },
});
</script>

<template>
  <Modal title="整单备注（内部，不打印）" class="w-1/3">
    <Form class="mx-4" />
  </Modal>
</template>
