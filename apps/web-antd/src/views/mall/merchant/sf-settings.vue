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
  Spin,
} from 'ant-design-vue';

import {
  getMerchantSfConfig,
  updateMerchantSfConfig,
} from '#/api/merchant/workbench';

import { SF_PAPER_SPEC_OPTIONS } from '../trade/logistics/sf/paper-spec';
import ShippingCards from './modules/shipping-cards.vue';
import {
  createDelegationForm,
  createSettingsForm,
  delegationPayload,
  settingsPayload,
} from './sf-settings-form';

const config = ref<MerchantWorkbenchApi.SfConfig>();
const form = ref<ReturnType<typeof createSettingsForm>>();
const delegationForm = ref<ReturnType<typeof createDelegationForm>>();
const loading = ref(false);
const saving = ref<'defaults' | 'delegation'>();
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
    delegationForm.value = createDelegationForm(data);
  } catch {
    // 请求层已提示具体错误，页面保留重试入口。
  } finally {
    loading.value = false;
  }
}

async function save(section: 'defaults' | 'delegation') {
  if (saving.value) return;
  const defaults = section === 'defaults';
  const payload = defaults
    ? form.value && settingsPayload(form.value)
    : delegationForm.value && delegationPayload(delegationForm.value);
  if (!payload) return;

  saving.value = section;
  try {
    await updateMerchantSfConfig(payload);
    if (!defaults && delegationForm.value)
      delegationForm.value.monthlyCard = '';
    message.success(defaults ? '顺丰发货设置已保存' : '平台代发设置已保存');

    const data = await getMerchantSfConfig();
    config.value = data;
    if (defaults) form.value = createSettingsForm(data);
    else delegationForm.value = createDelegationForm(data);
  } catch {
    // 请求层已提示具体错误，保留表单以便修正或重试。
  } finally {
    saving.value = undefined;
  }
}
onMounted(load);
</script>

<template>
  <Page auto-content-height title="顺丰发货设置">
    <ShippingCards>
      <Divider />
      <h3 class="mb-4 text-base font-medium">默认寄件设置</h3>
      <Spin v-if="loading" />
      <Alert v-else-if="!config" type="warning" message="发货设置加载失败">
        <template #action>
          <Button size="small" @click="load">重新加载</Button>
        </template>
      </Alert>
      <Form
        v-else-if="form"
        layout="vertical"
        name="sf-defaults"
        :model="form"
        class="max-w-4xl"
        @finish="save('defaults')"
      >
        <Alert
          v-if="!shippingReady"
          class="mb-4"
          show-icon
          type="warning"
          message="顺丰发货设置尚未完成"
          description="请补齐发货与退货产品、重量、可用面单纸张和退货地址。寄件人与地址按月结卡维护。"
        />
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
        <h3 class="mb-4 text-base font-medium">售后退货设置</h3>
        <div class="grid gap-x-5 md:grid-cols-2">
          <Form.Item
            label="默认退货产品"
            name="returnServiceCode"
            :rules="[{ required: true, message: '请选择默认退货产品' }]"
            extra="用于签收后预约取件的新运单。当场拒收时请顺丰按原单办理退回。"
          >
            <Select
              v-model:value="form.returnServiceCode"
              :options="returnProducts"
            />
          </Form.Item>
        </div>
        <Checkbox v-model:checked="form.returnSameAsSender" class="mb-4">
          退货寄回原订单发件地址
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
          <Button
            type="primary"
            html-type="submit"
            :loading="saving === 'defaults'"
            :disabled="saving === 'delegation'"
          >
            保存发货设置
          </Button>
        </div>
      </Form>
    </ShippingCards>
    <Card
      v-if="config?.delegateEnabled && delegationForm"
      title="平台代发（已启用）"
    >
      <Form
        layout="vertical"
        :model="delegationForm"
        name="sf-delegation"
        class="max-w-4xl"
        @finish="save('delegation')"
      >
        <Checkbox v-model:checked="delegationForm.delegateEnabled" class="mb-4">
          允许平台使用本店代发资料，为其他店铺发货
        </Checkbox>
        <template v-if="delegationForm.delegateEnabled">
          <Form.Item
            label="代发专用月结卡号"
            name="monthlyCard"
            :rules="[
              {
                required: !config.monthlyCardMasked,
                whitespace: true,
                message: '请输入平台代发使用的月结卡号',
              },
            ]"
          >
            <Input.Password
              v-model:value="delegationForm.monthlyCard"
              autocomplete="new-password"
              :maxlength="64"
              :placeholder="
                config.monthlyCardMasked
                  ? '已配置，留空保留'
                  : '请输入代发专用月结卡号'
              "
            />
          </Form.Item>
          <div class="grid gap-x-5 md:grid-cols-2">
            <Form.Item
              v-for="field in addressFields"
              :key="field.sender"
              :name="field.sender"
              :label="
                field.sender === 'senderName' ? '代发寄件人' : field.label
              "
              :rules="[
                {
                  required: field.sender !== 'senderDistrict',
                  whitespace: true,
                  message: `请填写${field.label}`,
                },
              ]"
            >
              <Input
                v-model:value="delegationForm[field.sender]"
                :maxlength="field.max"
              />
            </Form.Item>
          </div>
        </template>
        <Button
          type="primary"
          html-type="submit"
          :loading="saving === 'delegation'"
          :disabled="saving === 'defaults'"
        >
          保存代发设置
        </Button>
      </Form>
    </Card>
  </Page>
</template>
