<script setup lang="ts">
import type { ShippingCard } from '#/api/mall/trade/logistics/shipping-card';

import { computed, reactive, ref } from 'vue';

import {
  Button,
  Form,
  Input,
  InputNumber,
  message,
  Select,
  Tag,
} from 'ant-design-vue';

import {
  updateShippingCardDefaults,
  updateShippingCardReturns,
} from '#/api/mall/trade/logistics/shipping-card';

import { SF_PAPER_SPEC_OPTIONS } from '../../trade/logistics/sf/paper-spec';

const props = defineProps<{ card: ShippingCard }>();
const savedPaper = SF_PAPER_SPEC_OPTIONS.find(
  (spec) =>
    spec.widthMm === props.card.paperWidthMm &&
    spec.heightMm === props.card.paperHeightMm &&
    spec.dpi === props.card.dpi,
);
const paperOptions = computed(() =>
  SF_PAPER_SPEC_OPTIONS.filter((spec) =>
    props.card.supportedPaperSpecs?.includes(spec.value),
  ),
);
const paperSelectOptions = computed(() => {
  if (savedPaper && !paperOptions.value.includes(savedPaper)) {
    return [
      ...paperOptions.value,
      {
        ...savedPaper,
        disabled: true,
        label: `${savedPaper.label}（暂不可用）`,
      },
    ];
  }
  return paperOptions.value;
});
const defaults = reactive({
  defaultWeightKg: props.card.defaultWeightKg ?? undefined,
  paperSpec: savedPaper?.value,
});
const returns = reactive({
  destination: props.card.returnSameAsSender === false ? 'warehouse' : 'sender',
  returnName: props.card.returnName ?? '',
  returnPhone: props.card.returnPhone ?? '',
  returnProvince: props.card.returnProvince ?? '',
  returnCity: props.card.returnCity ?? '',
  returnDistrict: props.card.returnDistrict ?? '',
  returnAddress: props.card.returnAddress ?? '',
});
const addressFields = [
  ['returnName', '退货收件人', 64],
  ['returnPhone', '手机号', 11],
  ['returnProvince', '省', 64],
  ['returnCity', '市', 64],
  ['returnDistrict', '区县', 64],
  ['returnAddress', '详细地址', 512],
] as const;
const destinations = [
  { value: 'sender', label: '寄回原订单发件地址' },
  { value: 'warehouse', label: '指定售后仓' },
];
const savingDefaults = ref(false);
const savingReturns = ref(false);

async function saveDefaults() {
  if (savingDefaults.value || !defaults.defaultWeightKg) return;
  const paper = paperOptions.value.find(
    (option) => option.value === defaults.paperSpec,
  );
  savingDefaults.value = true;
  try {
    await updateShippingCardDefaults(props.card.id, {
      defaultWeightKg: defaults.defaultWeightKg,
      ...(paper
        ? {
            paperWidthMm: paper.widthMm,
            paperHeightMm: paper.heightMm,
            dpi: paper.dpi,
          }
        : {}),
    });
    message.success('本卡寄件设置已保存');
  } catch {
    // 请求层提示错误，保留表单以便重试。
  } finally {
    savingDefaults.value = false;
  }
}

async function saveReturns() {
  if (savingReturns.value) return;
  savingReturns.value = true;
  try {
    await updateShippingCardReturns(props.card.id, {
      returnSameAsSender: returns.destination === 'sender',
      ...(returns.destination === 'sender'
        ? {}
        : Object.fromEntries(
            addressFields.map(([field]) => [field, returns[field].trim()]),
          )),
    });
    message.success('本卡退货设置已保存');
  } catch {
    // 请求层提示错误，保留表单以便重试。
  } finally {
    savingReturns.value = false;
  }
}
</script>

<template>
  <Form
    class="border-t border-border p-4"
    :name="`sf-defaults-${card.id}`"
    :model="defaults"
    layout="vertical"
    @finish="saveDefaults"
  >
    <h4 class="font-medium">默认寄件设置</h4>
    <p class="mb-3 text-sm text-muted-foreground">使用本卡发货时生效。</p>
    <div class="grid gap-x-4 md:grid-cols-3">
      <Form.Item label="发货产品">
        <Tag color="blue">电商标快</Tag>
      </Form.Item>
      <Form.Item
        label="默认包裹重量（kg）"
        name="defaultWeightKg"
        :rules="[
          {
            required: true,
            type: 'number',
            min: 0.001,
            message: '请输入有效包裹重量',
          },
        ]"
      >
        <InputNumber
          v-model:value="defaults.defaultWeightKg"
          :min="0.001"
          :max="9999999.999"
          :precision="3"
          class="w-full"
        />
      </Form.Item>
      <Form.Item
        label="面单纸张"
        name="paperSpec"
        :rules="[
          {
            required: !savedPaper && paperOptions.length > 0,
            message: '请选择面单纸张',
          },
        ]"
      >
        <Select
          v-model:value="defaults.paperSpec"
          :options="paperSelectOptions"
          :disabled="paperOptions.length === 0"
          :placeholder="
            paperOptions.length ? '请选择面单纸张' : '暂无可选顺丰面单模板'
          "
        />
      </Form.Item>
    </div>
    <Button type="primary" html-type="submit" :loading="savingDefaults">
      保存寄件设置
    </Button>
  </Form>
  <Form
    class="border-t border-border p-4"
    :name="`sf-returns-${card.id}`"
    :model="returns"
    layout="vertical"
    @finish="saveReturns"
  >
    <h4 class="font-medium">售后退货设置</h4>
    <p class="mb-3 text-sm text-muted-foreground">
      适用于本卡发货且已签收的订单。当场拒收由顺丰按原单退回。
    </p>
    <div class="grid gap-x-4 md:grid-cols-2">
      <Form.Item label="新单退回产品">
        <Tag color="blue">顺丰标快</Tag>
      </Form.Item>
      <Form.Item label="退货地址" name="destination">
        <Select v-model:value="returns.destination" :options="destinations" />
      </Form.Item>
      <template v-if="returns.destination === 'warehouse'">
        <Form.Item
          v-for="[field, label, max] in addressFields"
          :key="field"
          :label="label"
          :name="field"
          :rules="[
            { required: true, whitespace: true, message: `请填写${label}` },
            ...(field === 'returnPhone'
              ? [{ pattern: /^1[0-9]{10}$/, message: '请输入11位手机号' }]
              : []),
          ]"
        >
          <Input v-model:value="returns[field]" :maxlength="max" />
        </Form.Item>
      </template>
    </div>
    <Button html-type="submit" :loading="savingReturns">保存退货设置</Button>
  </Form>
</template>
