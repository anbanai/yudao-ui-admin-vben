<script lang="ts" setup>
import type { MerchantWorkbenchApi } from '#/api/merchant/workbench';

import { computed, onMounted, ref } from 'vue';

import { Page } from '@vben/common-ui';

import {
  Alert,
  Button,
  Card,
  Checkbox,
  Divider,
  Form,
  Input,
  InputNumber,
  message,
  Select,
} from 'ant-design-vue';

import {
  getMerchantSfConfig,
  updateMerchantSfConfig,
} from '#/api/merchant/workbench';

import { SF_PAPER_SPEC_OPTIONS } from '../trade/logistics/sf/paper-spec';
import ShippingCards from './modules/shipping-cards.vue';
import { createSettingsForm, settingsPayload } from './sf-settings-form';

const config = ref<MerchantWorkbenchApi.SfConfig>();
const form = ref<ReturnType<typeof createSettingsForm>>();
const loading = ref(false);
const saving = ref(false);
const paperOptions = computed(() => {
  const savedForm = config.value && createSettingsForm(config.value);
  return SF_PAPER_SPEC_OPTIONS.flatMap((paper) => {
    if (savedForm?.supportedPaperSpecs.includes(paper.value)) return [paper];
    if (paper.value === savedForm?.paperSpec) {
      return [{ ...paper, disabled: true, label: `${paper.label}（已停用）` }];
    }
    return [];
  });
});
const shippingReady = computed(
  () =>
    config.value?.shippingSettingsConfigured &&
    !form.value?.hasUnavailableSavedPaper,
);
const returnProducts = [
  { value: '1', label: '顺丰特快' },
  { value: '2', label: '顺丰标快' },
];
const shippingProducts = [
  { value: '247', label: '电商标快' },
  ...returnProducts,
];
const addressFields = [
  { label: '联系人', sender: 'senderName', returns: 'returnName', max: 64 },
  { label: '手机号', sender: 'senderPhone', returns: 'returnPhone', max: 32 },
  { label: '省', sender: 'senderProvince', returns: 'returnProvince', max: 64 },
  { label: '市', sender: 'senderCity', returns: 'returnCity', max: 64 },
  {
    label: '区县',
    sender: 'senderDistrict',
    returns: 'returnDistrict',
    max: 64,
  },
  {
    label: '详细地址',
    sender: 'senderAddress',
    returns: 'returnAddress',
    max: 512,
  },
] as const;

async function load() {
  loading.value = true;
  try {
    const data = await getMerchantSfConfig();
    config.value = data;
    form.value = createSettingsForm(data);
  } finally {
    loading.value = false;
  }
}

async function save() {
  if (!form.value || saving.value) return;
  saving.value = true;
  try {
    await updateMerchantSfConfig(settingsPayload(form.value));
    form.value.monthlyCard = '';
    message.success('顺丰发货设置已保存');
    await load();
  } finally {
    saving.value = false;
  }
}
onMounted(load);
</script>

<template>
  <Page auto-content-height title="顺丰发货设置">
    <ShippingCards />
    <Card title="默认寄件与退货设置" :loading="loading">
      <Alert v-if="!config" type="warning" message="发货设置加载失败">
        <template #action>
          <Button size="small" @click="load">重新加载</Button>
        </template>
      </Alert>
      <Form
        v-if="config && form"
        layout="vertical"
        :model="form"
        class="max-w-4xl"
        @finish="save"
      >
        <Alert
          v-if="!shippingReady"
          class="mb-4"
          show-icon
          type="warning"
          message="顺丰发货设置尚未完成"
          description="请补齐发货与退货产品、重量、可用面单纸张和退货地址。各仓月结卡和发件资料在上方管理，打单时选择在线工作站。"
        />
        <h3 class="mb-4 text-base font-medium">默认寄件设置</h3>
        <div class="grid gap-x-5 md:grid-cols-2">
          <Form.Item
            label="默认发货产品"
            name="serviceCode"
            :rules="[{ required: true, message: '请选择默认发货产品' }]"
          >
            <Select
              v-model:value="form.serviceCode"
              :options="shippingProducts"
              placeholder="请选择默认发货产品"
            />
          </Form.Item>
          <Form.Item
            label="默认包裹重量（kg）"
            name="defaultWeightKg"
            :rules="[{ required: true, message: '请输入默认包裹重量' }]"
          >
            <InputNumber
              v-model:value="form.defaultWeightKg"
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
                required:
                  config.supportedPaperSpecs.length > 0 &&
                  !form.hasUnavailableSavedPaper,
                message: '请选择面单纸张',
              },
            ]"
          >
            <Select
              v-model:value="form.paperSpec"
              :options="paperOptions"
              :disabled="!config.supportedPaperSpecs.length"
              placeholder="请联系平台开通顺丰面单模板"
            />
            <div
              v-if="form.hasUnavailableSavedPaper"
              class="mt-1 text-sm text-gray-500"
            >
              已保存的纸张 {{ config.paperWidthMm }}×{{ config.paperHeightMm }}
              mm 暂不可用。可以另选纸张，或先保存其他设置。
            </div>
          </Form.Item>
        </div>
        <Divider />
        <Form.Item label="平台代发">
          <Checkbox v-model:checked="form.delegateEnabled">
            允许平台使用本店月结卡和发件地址，为其他店铺发货
          </Checkbox>
        </Form.Item>
        <Form.Item
          v-if="form.delegateEnabled"
          label="代发专用月结卡号"
          name="monthlyCard"
          :rules="[
            {
              required: !form.monthlyCardConfigured,
              whitespace: true,
              message: '请输入平台代发使用的月结卡号',
            },
          ]"
          extra="此卡仅供平台跨店代发使用。商品运单使用的月结卡在上方寄件月结卡列表中维护。"
        >
          <Input.Password
            v-model:value="form.monthlyCard"
            autocomplete="new-password"
            :maxlength="64"
            :placeholder="
              form.monthlyCardConfigured
                ? '已配置，留空保留'
                : '请输入代发专用月结卡号'
            "
          />
        </Form.Item>
        <h3 class="mb-4 text-base font-medium">发件信息</h3>
        <div class="grid gap-x-5 md:grid-cols-2">
          <Form.Item
            v-for="field in addressFields"
            :key="field.sender"
            :name="field.sender"
            :label="field.sender === 'senderName' ? '发件人' : field.label"
            :rules="[
              {
                required:
                  form.returnSameAsSender && field.sender !== 'senderDistrict',
                whitespace: true,
                message: `请填写${field.label}`,
              },
            ]"
          >
            <Input v-model:value="form[field.sender]" :maxlength="field.max" />
          </Form.Item>
        </div>
        <Divider />
        <h3 class="mb-4 text-base font-medium">售后退货设置</h3>
        <div class="grid gap-x-5 md:grid-cols-2">
          <Form.Item
            label="默认退货产品"
            name="returnServiceCode"
            :rules="[{ required: true }]"
            extra="用于签收后预约取件的新运单。当场拒收时请顺丰按原单办理退回。"
          >
            <Select
              v-model:value="form.returnServiceCode"
              :options="returnProducts"
            />
          </Form.Item>
        </div>
        <Checkbox v-model:checked="form.returnSameAsSender" class="mb-4">
          退货地址同发件地址
        </Checkbox>
        <div
          v-if="!form.returnSameAsSender"
          class="grid gap-x-5 md:grid-cols-2"
        >
          <Form.Item
            v-for="field in addressFields"
            :key="field.returns"
            :name="field.returns"
            :label="field.returns === 'returnName' ? '退货收件人' : field.label"
            :rules="[
              {
                required: field.returns !== 'returnDistrict',
                whitespace: true,
                message: `请填写${field.label}`,
              },
            ]"
          >
            <Input v-model:value="form[field.returns]" :maxlength="field.max" />
          </Form.Item>
        </div>
        <div class="mt-4">
          <Button type="primary" html-type="submit" :loading="saving">
            保存发货设置
          </Button>
        </div>
      </Form>
    </Card>
  </Page>
</template>
