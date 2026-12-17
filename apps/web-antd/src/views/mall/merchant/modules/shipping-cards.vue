<script setup lang="ts">
import type { FormInstance } from 'ant-design-vue';

import type {
  CreateShippingCard,
  ShippingCard,
} from '#/api/mall/trade/logistics/shipping-card';

import { onMounted, ref } from 'vue';

import { Alert, Button, Card, Form, Input, Modal, Tag } from 'ant-design-vue';

import {
  createMerchantShippingCard,
  getMerchantShippingCards,
  updateMerchantShippingCard,
} from '#/api/mall/trade/logistics/shipping-card';

import ShippingCardSettings from './shipping-card-settings.vue';

const cards = ref<ShippingCard[]>([]);
const expandedId = ref<number>();
const loading = ref(false);
const loadFailed = ref(false);
const open = ref(false);
const editing = ref<ShippingCard>();
const saving = ref(false);
const formRef = ref<FormInstance>();
function emptyForm(): CreateShippingCard {
  return {
    name: '',
    monthlyCard: '',
    senderName: '',
    senderPhone: '',
    senderProvince: '',
    senderCity: '',
    senderDistrict: '',
    senderAddress: '',
  };
}
const form = ref(emptyForm());
const addressFields = [
  ['senderName', '发件人', 64],
  ['senderPhone', '联系电话', 64],
  ['senderProvince', '省份', 64],
  ['senderCity', '城市', 64],
  ['senderDistrict', '区县', 64],
  ['senderAddress', '详细地址', 512],
] as const;
async function load() {
  loading.value = true;
  loadFailed.value = false;
  try {
    cards.value = await getMerchantShippingCards();
    if (!cards.value.some((card) => card.id === expandedId.value)) {
      expandedId.value = cards.value[0]?.id;
    }
  } catch {
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}
function startCreate() {
  editing.value = undefined;
  form.value = emptyForm();
  open.value = true;
}
function startEdit(id: number) {
  const card = cards.value.find((item) => item.id === id);
  if (!card) return;
  editing.value = card;
  form.value = {
    ...emptyForm(),
    name: card.name,
    senderName: card.senderName,
    senderPhone: card.senderPhone,
    senderProvince: card.senderProvince,
    senderCity: card.senderCity,
    senderDistrict: card.senderDistrict,
    senderAddress: card.senderAddress,
  };
  open.value = true;
}
async function save() {
  if (saving.value) return;
  saving.value = true;
  try {
    await formRef.value?.validate();
    const { monthlyCard, ...settings } = form.value;
    const saved = await (editing.value
      ? updateMerchantShippingCard(editing.value.id, settings)
      : createMerchantShippingCard({ ...settings, monthlyCard }));
    const index = cards.value.findIndex((card) => card.id === saved.id);
    if (index === -1) cards.value.push(saved);
    else cards.value[index] = { ...cards.value[index], ...saved };
    expandedId.value = saved.id;
    form.value = emptyForm();
    open.value = false;
  } finally {
    saving.value = false;
  }
}
onMounted(load);
</script>
<template>
  <Card class="mb-4" title="寄件月结卡">
    <template #extra>
      <Button
        type="primary"
        :disabled="loading || loadFailed"
        @click="startCreate"
      >
        新增月结卡
      </Button>
    </template>
    <Alert
      class="mb-4"
      type="info"
      show-icon
      message="资料齐全即可配置运费模板并提交顺丰下单，实际出单结果以顺丰返回为准。"
    />
    <Alert v-if="loadFailed" type="warning" message="寄件月结卡加载失败">
      <template #action>
        <Button size="small" @click="load">重试</Button>
      </template>
    </Alert>
    <div v-else-if="loading" role="status">正在加载月结卡…</div>
    <div v-else-if="cards.length === 0">请先新增顺丰月结卡。</div>
    <div v-else class="space-y-3">
      <section
        v-for="card in cards"
        :key="card.id"
        :data-card-id="card.id"
        class="overflow-hidden rounded-md border border-border"
      >
        <div
          class="flex flex-wrap items-center gap-x-4 gap-y-2 bg-muted/50 px-4 py-3"
        >
          <div class="min-w-0 flex-1">
            <h3 class="font-medium">
              {{ card.name }}
              <span class="ml-2 text-xs text-muted-foreground">
                {{ card.maskedMonthlyCard }}
              </span>
            </h3>
            <p class="break-words text-sm text-muted-foreground">
              {{
                [
                  card.senderProvince,
                  card.senderCity,
                  card.senderDistrict,
                  card.senderAddress,
                ]
                  .filter(Boolean)
                  .join(' ')
              }}
              {{ card.senderName }} {{ card.senderPhone }}
            </p>
          </div>
          <Tag :color="card.shippingDetailsComplete ? 'green' : 'orange'">
            {{
              card.shippingDetailsComplete ? '寄件资料完整' : '待补全寄件资料'
            }}
          </Tag>
          <Button type="link" @click="startEdit(card.id)">编辑寄件资料</Button>
          <Button
            type="link"
            :aria-expanded="expandedId === card.id"
            :aria-controls="`sf-card-settings-${card.id}`"
            @click="expandedId = expandedId === card.id ? undefined : card.id"
          >
            {{ expandedId === card.id ? '收起设置' : '展开设置' }}
          </Button>
        </div>
        <div
          v-show="expandedId === card.id"
          :id="`sf-card-settings-${card.id}`"
        >
          <ShippingCardSettings :card="card" />
        </div>
      </section>
    </div>
    <Modal
      v-model:open="open"
      :title="editing ? '编辑月结卡寄件资料' : '新增顺丰月结卡'"
      ok-text="保存"
      :confirm-loading="saving"
      destroy-on-close
      @ok="save"
    >
      <Form ref="formRef" :model="form" layout="vertical">
        <Form.Item
          label="月结卡名称"
          name="name"
          :rules="[{ required: true, whitespace: true }]"
        >
          <Input v-model:value="form.name" :maxlength="64" />
        </Form.Item>
        <Form.Item v-if="editing" label="顺丰月结卡号">
          {{ editing.maskedMonthlyCard }}
        </Form.Item>
        <Form.Item
          v-else
          label="顺丰月结卡号"
          extra="保存后即可配置模板和商品，实际出单结果以顺丰返回为准。"
          name="monthlyCard"
          :rules="[
            {
              required: true,
              pattern: /^\d{10}$/,
              message: '请输入十位顺丰月结账号',
            },
          ]"
        >
          <Input.Password
            v-model:value="form.monthlyCard"
            autocomplete="new-password"
            inputmode="numeric"
            :maxlength="10"
          />
        </Form.Item>
        <div class="grid grid-cols-2 gap-x-4">
          <Form.Item
            v-for="[key, label, max] in addressFields"
            :key="key"
            :name="key"
            :label="label"
            :rules="[{ required: true, whitespace: true }]"
          >
            <Input v-model:value="form[key]" :maxlength="max" />
          </Form.Item>
        </div>
      </Form>
    </Modal>
  </Card>
</template>
