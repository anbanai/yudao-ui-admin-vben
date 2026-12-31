<script lang="ts" setup>
import type { MallOrderApi } from '#/api/mall/trade/order';

import { computed, ref } from 'vue';

import { useAccess } from '@vben/access';

import {
  Alert,
  Button,
  Card,
  Input,
  Modal,
  Popconfirm,
  Select,
} from 'ant-design-vue';

import {
  createReshipments,
  deleteReshipment,
  updateReshipment,
} from '#/api/mall/trade/order';
import { withOperationFeedback } from '#/utils/operation-feedback';

import { logisticsNoRule } from '../logistics-no';

const props = defineProps<{
  carriers: { id: number; name: string }[];
  order: MallOrderApi.Order;
}>();
const emit = defineEmits(['success']);
const { hasAccessByCodes } = useAccess();
const editable = computed(() => hasAccessByCodes(['trade:order:update']));
const parcels = computed(() => {
  const { order } = props;
  const originals: MallOrderApi.OrderSub[] = order.subOrders?.length
    ? order.subOrders
    : [
        {
          canReship: order.canReship,
          logisticsId: order.logisticsId,
          logisticsNo: order.logisticsNo,
        },
      ];
  return originals
    .map((original, index) => ({
      ...original,
      label: [`包裹 ${index + 1}`, original.merchantName]
        .filter(Boolean)
        .join(' · '),
      carrier: props.carriers.find((c) => c.id === original.logisticsId)?.name,
      rows: (order.reshipments ?? []).filter(
        (row) => (row.subOrderId ?? undefined) === original.id,
      ),
    }))
    .filter(
      (parcel) =>
        parcel.rows.length > 0 || (editable.value && parcel.canReship),
    );
});

type Parcel = (typeof parcels.value)[number];
const current = ref<Parcel>();
const editingId = ref<number>();
const drafts = ref<{ logisticsId?: number; logisticsNo: string }[]>([]);
const error = ref('');
const saving = ref(false);

function open(parcel: Parcel, row?: MallOrderApi.Reshipment) {
  current.value = parcel;
  editingId.value = row?.id;
  drafts.value = [
    { logisticsId: row?.logisticsId, logisticsNo: row?.logisticsNo ?? '' },
  ];
  error.value = '';
}

async function save() {
  const orderId = props.order.id;
  const parcel = current.value;
  if (!orderId || !editable.value || !parcel?.canReship || saving.value) return;
  error.value = '';
  const items: MallOrderApi.ReshipmentItem[] = [];
  for (const [index, draft] of drafts.value.entries()) {
    const logisticsNo = draft.logisticsNo.trim();
    const result = logisticsNoRule().safeParse(logisticsNo);
    if (!draft.logisticsId || !result.success) {
      error.value = `第 ${index + 1} 条：${draft.logisticsId ? result.error?.issues[0]?.message : '请选择快递公司'}`;
      return;
    }
    items.push({ logisticsId: draft.logisticsId, logisticsNo });
  }
  saving.value = true;
  try {
    await withOperationFeedback(() =>
      editingId.value
        ? updateReshipment({ id: editingId.value, item: items[0]!, orderId })
        : createReshipments({ items, orderId, subOrderId: parcel.id }),
    );
    current.value = undefined;
    emit('success');
  } finally {
    saving.value = false;
  }
}

async function revoke(id: number) {
  const orderId = props.order.id;
  if (!orderId || !editable.value || saving.value) return;
  saving.value = true;
  try {
    await withOperationFeedback(() => deleteReshipment(orderId, id));
    emit('success');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <Card v-if="parcels.length" class="mb-4" size="small" title="物流信息">
    <div v-for="parcel in parcels" :key="parcel.id ?? 'legacy'" class="py-2">
      <div class="flex flex-wrap items-center gap-x-4">
        <strong>{{ parcel.label }}</strong>
        <span class="break-all">
          {{ parcel.carrier }} {{ parcel.logisticsNo }}
        </span>
        <Button
          v-if="editable && parcel.canReship"
          type="link"
          :disabled="saving"
          @click="open(parcel)"
        >
          添加补寄
        </Button>
      </div>
      <div
        v-for="(row, index) in parcel.rows"
        :key="row.id"
        class="ml-4 mt-2 flex flex-wrap items-center gap-x-4 rounded bg-gray-50 px-3 py-1"
      >
        <span>补寄包裹 {{ index + 1 }}</span>
        <span class="break-all">
          {{ row.logisticsName }} {{ row.logisticsNo }}
        </span>
        <div v-if="editable && parcel.canReship" class="ml-auto">
          <Button type="link" :disabled="saving" @click="open(parcel, row)">
            修改
          </Button>
          <Popconfirm
            :title="`确认撤销补寄记录 ${row.logisticsNo}？撤销后客户将无法查看此记录。`"
            ok-text="确认撤销"
            cancel-text="取消"
            @confirm="revoke(row.id)"
          >
            <Button danger type="link" :disabled="saving">撤销</Button>
          </Popconfirm>
        </div>
      </div>
    </div>
    <Modal
      v-if="current"
      open
      :title="editingId ? '修改补寄包裹' : '添加补寄包裹'"
      ok-text="确认保存"
      cancel-text="取消"
      :confirm-loading="saving"
      :cancel-button-props="{ disabled: saving }"
      :closable="!saving"
      :mask-closable="false"
      :keyboard="!saving"
      @cancel="current = undefined"
      @ok="save"
    >
      <div>原包裹：{{ current.label }}</div>
      <div class="mb-4 break-all">原单号：{{ current.logisticsNo }}</div>
      <div
        v-for="(draft, index) in drafts"
        :key="index"
        class="mb-3 flex gap-2"
      >
        <Select
          v-model:value="draft.logisticsId"
          class="w-2/5"
          placeholder="快递公司"
          :options="carriers"
          :field-names="{ label: 'name', value: 'id' }"
          :disabled="saving"
        />
        <Input
          v-model:value="draft.logisticsNo"
          class="min-w-0 flex-1"
          :maxlength="64"
          placeholder="请输入物流单号"
          :disabled="saving"
        />
        <Button
          v-if="drafts.length > 1"
          danger
          type="link"
          :disabled="saving"
          @click="drafts.splice(index, 1)"
        >
          删除
        </Button>
      </div>
      <Button
        v-if="!editingId"
        block
        type="dashed"
        :disabled="saving"
        @click="drafts.push({ logisticsNo: '' })"
      >
        添加一条
      </Button>
      <Alert v-if="error" type="error" class="mt-3" :message="error" />
    </Modal>
  </Card>
</template>
