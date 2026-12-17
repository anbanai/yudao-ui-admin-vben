<script lang="ts" setup>
import type { MerchantWorkbenchApi } from '#/api/merchant/workbench';

import { onMounted, ref } from 'vue';

import { Page } from '@vben/common-ui';

import { Button, Card, Checkbox, Form, Input, message } from 'ant-design-vue';

import {
  getMerchantSfConfig,
  updateMerchantSfConfig,
} from '#/api/merchant/workbench';

import ShippingCards from './modules/shipping-cards.vue';
import { createDelegationForm, delegationPayload } from './sf-settings-form';

const config = ref<MerchantWorkbenchApi.SfConfig>();
const delegationForm = ref<ReturnType<typeof createDelegationForm>>();
const saving = ref(false);
const addressFields = [
  { label: '联系人', sender: 'senderName', max: 64 },
  { label: '手机号', sender: 'senderPhone', max: 32 },
  { label: '省', sender: 'senderProvince', max: 64 },
  { label: '市', sender: 'senderCity', max: 64 },
  { label: '区县', sender: 'senderDistrict', max: 64 },
  { label: '详细地址', sender: 'senderAddress', max: 512 },
] as const;

async function load() {
  try {
    config.value = await getMerchantSfConfig();
    delegationForm.value = createDelegationForm(config.value);
  } catch {
    // 平台代发独立加载，月结卡可继续编辑。
  }
}

async function saveDelegation() {
  if (saving.value || !delegationForm.value) return;
  saving.value = true;
  try {
    await updateMerchantSfConfig(delegationPayload(delegationForm.value));
    message.success('平台代发设置已保存');
    if (!delegationForm.value.delegateEnabled && config.value) {
      config.value.delegateEnabled = false;
    }
    await load();
  } catch {
    // 请求层提示错误，保留表单以便重试。
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>

<template>
  <Page auto-content-height title="顺丰发货设置">
    <ShippingCards />
    <Card
      v-if="config?.delegateEnabled && delegationForm"
      title="平台代发（已启用）"
    >
      <Form
        layout="vertical"
        :model="delegationForm"
        name="sf-delegation"
        class="max-w-4xl"
        @finish="saveDelegation"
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
        <Button type="primary" html-type="submit" :loading="saving">
          保存代发设置
        </Button>
      </Form>
    </Card>
  </Page>
</template>
