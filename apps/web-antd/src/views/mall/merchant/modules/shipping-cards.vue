<script setup lang="ts">
import type { FormInstance } from 'ant-design-vue';

import type { MallSfLogisticsApi } from '#/api/mall/trade/logistics/sf';
import type {
  CreateShippingCard,
  ShippingCard,
} from '#/api/mall/trade/logistics/shipping-card';

import { onMounted, ref } from 'vue';

import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Modal,
  Select,
  Table,
  Tag,
} from 'ant-design-vue';

import {
  confirmMerchantShippingCard,
  createMerchantShippingCard,
  getMerchantPrintDevices,
  getMerchantShippingCards,
  updateMerchantShippingCard,
} from '#/api/mall/trade/logistics/shipping-card';

const cards = ref<ShippingCard[]>([]);
const devices = ref<MallSfLogisticsApi.Device[]>([]);
const loading = ref(false);
const loadFailed = ref(false);
const open = ref(false);
const editing = ref<ShippingCard>();
const saving = ref(false);
const checking = ref<number>();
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
const columns = [
  { title: '月结卡名称', dataIndex: 'name' },
  { title: '卡号', dataIndex: 'maskedMonthlyCard' },
  { title: '发件地址', key: 'address' },
  { title: '默认打印工作站', key: 'device' },
  { title: '顺丰授权', key: 'status' },
  { title: '操作', key: 'action' },
];

async function load() {
  loading.value = true;
  loadFailed.value = false;
  try {
    const [list, availableDevices] = await Promise.all([
      getMerchantShippingCards(),
      getMerchantPrintDevices(),
    ]);
    cards.value = list;
    devices.value = availableDevices;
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
    defaultDeviceId: card.defaultDeviceId,
  };
  open.value = true;
}
function deviceName(id?: number) {
  if (!id) return '待设置';
  return (
    devices.value.find((item) => item.id === id)?.deviceName || `工作站 #${id}`
  );
}
async function save() {
  if (saving.value) return;
  saving.value = true;
  try {
    await formRef.value?.validate();
    const { monthlyCard, ...settings } = form.value;
    await (editing.value
      ? updateMerchantShippingCard(editing.value.id, settings)
      : createMerchantShippingCard({ ...settings, monthlyCard }));
    form.value = emptyForm();
    open.value = false;
    await load();
  } finally {
    saving.value = false;
  }
}
async function confirm(id: number) {
  if (checking.value !== undefined) return;
  checking.value = id;
  try {
    await confirmMerchantShippingCard(id);
  } finally {
    await load();
    checking.value = undefined;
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
      v-if="loadFailed"
      type="warning"
      message="寄件月结卡或工作站加载失败"
    >
      <template #action>
        <Button size="small" @click="load">重试</Button>
      </template>
    </Alert>
    <Table
      v-else
      row-key="id"
      :columns="columns"
      :data-source="cards"
      :loading="loading"
      :pagination="false"
      :scroll="{ x: 800 }"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'address'">
          {{
            [
              record.senderProvince,
              record.senderCity,
              record.senderDistrict,
              record.senderAddress,
            ]
              .filter(Boolean)
              .join(' ')
          }}<br />{{ record.senderName }} {{ record.senderPhone }}
        </template>
        <template v-else-if="column.key === 'device'">
          {{ deviceName(record.defaultDeviceId) }}
        </template>
        <template v-else-if="column.key === 'status'">
          <Tag :color="record.status === 'VERIFIED' ? 'green' : 'orange'">
            {{ record.status === 'VERIFIED' ? '已授权' : '待确认' }}
          </Tag>
          <div v-if="record.verificationMessage">
            {{ record.verificationMessage }}
          </div>
        </template>
        <template v-else-if="column.key === 'action'">
          <Button
            type="link"
            :disabled="checking !== undefined"
            @click="startEdit(record.id)"
          >
            编辑寄件资料
          </Button>
          <Button
            type="link"
            :disabled="checking !== undefined"
            :loading="checking === record.id"
            @click="confirm(record.id)"
          >
            {{ record.status === 'VERIFIED' ? '复核授权' : '重试授权确认' }}
          </Button>
        </template>
      </template>
    </Table>
    <Modal
      v-model:open="open"
      :title="editing ? '编辑月结卡寄件资料' : '新增顺丰月结卡'"
      :ok-text="editing ? '保存' : '保存并确认授权'"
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
          extra="首次使用生产月结卡，请先在顺丰开放平台控制台进入「开发者/ERP 对接 → 应用详情 → 绑定月结」。保存时系统会向顺丰核验授权。"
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
        <Form.Item
          label="默认打印工作站"
          name="defaultDeviceId"
          :rules="[{ required: true, message: '请选择默认打印工作站' }]"
        >
          <Select
            v-model:value="form.defaultDeviceId"
            :options="
              devices.filter((item) => item.status === 0 && !item.pending)
            "
            :field-names="{ label: 'deviceName', value: 'id' }"
            placeholder="请选择工作站"
          />
        </Form.Item>
      </Form>
    </Modal>
  </Card>
</template>
