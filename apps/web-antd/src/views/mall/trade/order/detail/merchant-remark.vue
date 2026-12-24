<script lang="ts" setup>
import type { MallOrderApi } from '#/api/mall/trade/order';

import { computed, ref } from 'vue';

import { Modal, Textarea } from 'ant-design-vue';

import { updateSubOrderMerchantRemark } from '#/api/mall/trade/order';
import { TableAction } from '#/components/table-action';
import { withOperationFeedback } from '#/utils/operation-feedback';

const props = defineProps<{
  orderId?: number;
  subOrder: MallOrderApi.OrderSub;
}>();
const emit = defineEmits(['success']);
const editable = computed(
  () =>
    props.orderId != null &&
    props.subOrder.id != null &&
    props.subOrder.merchantRemarkEditable === true,
);
const editing = ref(false);
const draft = ref('');
const saving = ref(false);

function edit() {
  draft.value = props.subOrder.merchantRemark ?? '';
  editing.value = true;
}

async function save() {
  const { orderId, subOrder } = props;
  const subOrderId = subOrder.id;
  if (
    !editable.value ||
    saving.value ||
    orderId == null ||
    subOrderId == null
  ) {
    return;
  }
  saving.value = true;
  try {
    await withOperationFeedback(async () => {
      await updateSubOrderMerchantRemark({
        id: orderId,
        subOrderId,
        merchantRemark: draft.value.trim(),
      });
      editing.value = false;
      emit('success');
    });
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div
    v-if="subOrder.merchantRemark?.trim() || editable"
    class="mt-2 flex flex-wrap items-center gap-2"
  >
    <span
      v-if="subOrder.merchantRemark?.trim()"
      class="whitespace-pre-wrap break-all"
      >商家备注：{{ subOrder.merchantRemark }}</span>
    <TableAction
      v-if="editable"
      :actions="[
        {
          label: subOrder.merchantRemark?.trim()
            ? '修改商家备注'
            : '添加商家备注',
          auth: ['trade:order:update'],
          type: 'link',
          onClick: edit,
        },
      ]"
    />
    <Modal
      v-if="editable && editing"
      v-model:open="editing"
      title="商家备注"
      ok-text="保存"
      :confirm-loading="saving"
      :cancel-button-props="{ disabled: saving }"
      :closable="!saving"
      :mask-closable="!saving"
      :keyboard="!saving"
      @ok="save"
    >
      <div class="mb-2">
        {{ subOrder.merchantName }} · 子订单号 {{ subOrder.no || subOrder.id }}
      </div>
      <p class="text-sm text-gray-500">
        备注会打印在本包裹的装箱明细上，开始制单后不可修改。
      </p>
      <Textarea
        v-model:value="draft"
        :maxlength="200"
        :rows="4"
        show-count
        placeholder="请输入商家备注，清空后保存可删除"
      />
    </Modal>
  </div>
</template>
