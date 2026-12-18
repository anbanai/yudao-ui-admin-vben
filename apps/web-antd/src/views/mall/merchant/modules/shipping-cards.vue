<script setup lang="ts">
import type { FormInstance } from 'ant-design-vue';

import type {
  CreateShippingCard,
  ShippingCard,
  ShippingCardOptions,
  ShippingCardSettings,
} from '#/api/mall/trade/logistics/shipping-card';

import { computed, onMounted, ref } from 'vue';

import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  message,
  Modal,
  Radio,
  Select,
  Tag,
} from 'ant-design-vue';

import {
  createMerchantShippingCard,
  getMerchantShippingCardOptions,
  getMerchantShippingCards,
  updateMerchantShippingCard,
} from '#/api/mall/trade/logistics/shipping-card';

import { SF_PAPER_SPEC_OPTIONS } from '../../trade/logistics/sf/paper-spec';
import {
  SF_RETURN_PRODUCTS,
  SF_SHIPPING_PRODUCTS,
  sfShippingProductName,
} from '../../trade/logistics/sf/product';

const cards = ref<ShippingCard[]>([]);
const loading = ref(true);
const loadFailed = ref(false);
const open = ref(false);
const editing = ref<ShippingCard>();
const saving = ref(false);
const loadingOptions = ref(false);
const optionsFailed = ref(false);
const options = ref<ShippingCardOptions>({});
const formRef = ref<FormInstance>();
type CardForm = Omit<
  CreateShippingCard,
  'defaults' | 'returns' | 'serviceCode'
> & {
  defaultWeightKg?: number;
  paperSpec?: string;
  returnAddress: string;
  returnCity: string;
  returnDistrict: string;
  returnName: string;
  returnPhone: string;
  returnProvince: string;
  returnSameAsSender: boolean;
  returnServiceCode: string;
  serviceCode?: string;
};

function emptyForm(): CardForm {
  return {
    name: '',
    monthlyCard: '',
    senderName: '',
    senderPhone: '',
    senderProvince: '',
    senderCity: '',
    senderDistrict: '',
    senderAddress: '',
    returnSameAsSender: true,
    returnServiceCode: '2',
    returnName: '',
    returnPhone: '',
    returnProvince: '',
    returnCity: '',
    returnDistrict: '',
    returnAddress: '',
  };
}
const form = ref(emptyForm());
const savedPaper = computed(() => findPaper(options.value));
const supportedPapers = computed(() =>
  SF_PAPER_SPEC_OPTIONS.filter((paper) =>
    options.value.supportedPaperSpecs?.includes(paper.value),
  ),
);
const paperOptions = computed(() => {
  const current = savedPaper.value;
  return current && !supportedPapers.value.includes(current)
    ? [
        ...supportedPapers.value,
        { ...current, disabled: true, label: `${current.label}（暂不可用）` },
      ]
    : supportedPapers.value;
});
const returnDestinations = [
  { value: 'sender', label: '寄回原订单发件地址' },
  { value: 'warehouse', label: '指定售后仓' },
];
const returnDestination = computed({
  get: () => (form.value.returnSameAsSender ? 'sender' : 'warehouse'),
  set: (value: string) => {
    form.value.returnSameAsSender = value === 'sender';
  },
});
const returnFields = [
  ['returnName', '退货收件人', 64],
  ['returnPhone', '手机号', 11],
  ['returnProvince', '省份', 64],
  ['returnCity', '城市', 64],
  ['returnDistrict', '区县', 64],
  ['returnAddress', '详细地址', 512],
] as const;
const addressFields = [
  ['senderName', '发件人', 64],
  ['senderPhone', '联系电话', 64],
  ['senderProvince', '省份', 64],
  ['senderCity', '城市', 64],
  ['senderDistrict', '区县', 64],
  ['senderAddress', '详细地址', 512],
] as const;
function findPaper(current: ShippingCardOptions) {
  return SF_PAPER_SPEC_OPTIONS.find(
    (paper) =>
      paper.widthMm === current.paperWidthMm &&
      paper.heightMm === current.paperHeightMm &&
      paper.dpi === current.dpi,
  );
}

async function load() {
  loading.value = true;
  loadFailed.value = false;
  try {
    cards.value = await getMerchantShippingCards();
  } catch {
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}
async function loadCreateOptions() {
  loadingOptions.value = true;
  optionsFailed.value = false;
  try {
    options.value = await getMerchantShippingCardOptions();
    form.value.defaultWeightKg = options.value.defaultWeightKg;
    form.value.paperSpec = savedPaper.value?.value;
  } catch {
    optionsFailed.value = true;
  } finally {
    loadingOptions.value = false;
  }
}

function startCreate() {
  editing.value = undefined;
  form.value = emptyForm();
  options.value = {};
  open.value = true;
  void loadCreateOptions();
}

function startEdit(card: ShippingCard) {
  editing.value = card;
  options.value = card;
  optionsFailed.value = false;
  form.value = {
    ...emptyForm(),
    name: card.name,
    serviceCode: card.serviceCode,
    senderName: card.senderName,
    senderPhone: card.senderPhone,
    senderProvince: card.senderProvince,
    senderCity: card.senderCity,
    senderDistrict: card.senderDistrict,
    senderAddress: card.senderAddress,
    defaultWeightKg: card.defaultWeightKg,
    paperSpec: savedPaper.value?.value,
    returnSameAsSender: card.returnSameAsSender !== false,
    returnServiceCode: card.returnServiceCode ?? '2',
    returnName: card.returnName ?? '',
    returnPhone: card.returnPhone ?? '',
    returnProvince: card.returnProvince ?? '',
    returnCity: card.returnCity ?? '',
    returnDistrict: card.returnDistrict ?? '',
    returnAddress: card.returnAddress ?? '',
  };
  open.value = true;
}

async function save() {
  if (
    saving.value ||
    loadingOptions.value ||
    optionsFailed.value ||
    !formRef.value
  )
    return;
  saving.value = true;
  try {
    await formRef.value.validate();
    const {
      monthlyCard,
      defaultWeightKg,
      paperSpec,
      returnSameAsSender,
      returnServiceCode,
      returnName,
      returnPhone,
      returnProvince,
      returnCity,
      returnDistrict,
      returnAddress,
      serviceCode,
      ...sender
    } = form.value;
    if (!serviceCode) return;
    const paper = supportedPapers.value.find(
      (item) => item.value === paperSpec,
    );
    const settings: ShippingCardSettings = {
      ...sender,
      serviceCode,
      returns: returnSameAsSender
        ? { returnSameAsSender, returnServiceCode }
        : {
            returnSameAsSender,
            returnServiceCode,
            returnName: returnName.trim(),
            returnPhone: returnPhone.trim(),
            returnProvince: returnProvince.trim(),
            returnCity: returnCity.trim(),
            returnDistrict: returnDistrict.trim(),
            returnAddress: returnAddress.trim(),
          },
    };
    if (
      typeof defaultWeightKg === 'number' &&
      (defaultWeightKg !== options.value.defaultWeightKg ||
        paperSpec !== savedPaper.value?.value)
    ) {
      settings.defaults = {
        defaultWeightKg,
        ...(paper && paperSpec !== savedPaper.value?.value
          ? {
              paperWidthMm: paper.widthMm,
              paperHeightMm: paper.heightMm,
              dpi: paper.dpi,
            }
          : {}),
      };
    }
    const saved = await (editing.value
      ? updateMerchantShippingCard(editing.value.id, settings)
      : createMerchantShippingCard({ ...settings, monthlyCard }));
    const index = cards.value.findIndex((card) => card.id === saved.id);
    if (index === -1) cards.value.push(saved);
    else cards.value[index] = saved;
    open.value = false;
    message.success('月结卡已保存');
  } catch {
    // 字段校验和请求层分别提示错误，保留表单以便重试。
  } finally {
    saving.value = false;
  }
}
onMounted(load);
</script>
<template>
  <Card class="mb-4" title="月结卡与寄件资料">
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
          <Tag v-if="card.serviceCode" color="blue">
            {{ sfShippingProductName(card.serviceCode) }}
          </Tag>
          <Tag :color="card.shippingDetailsComplete ? 'green' : 'orange'">
            {{
              card.shippingDetailsComplete ? '寄件资料完整' : '待补全寄件资料'
            }}
          </Tag>
          <Button type="link" @click="startEdit(card)">编辑月结卡</Button>
        </div>
      </section>
    </div>
    <Modal
      v-model:open="open"
      :title="editing ? '编辑月结卡' : '新增月结卡'"
      :width="720"
      :body-style="{ maxHeight: 'min(72dvh, 820px)', overflowY: 'auto' }"
      :ok-button-props="{ disabled: loadingOptions || optionsFailed }"
      :cancel-button-props="{ disabled: saving || loadingOptions }"
      :closable="!saving && !loadingOptions"
      :keyboard="!saving && !loadingOptions"
      :mask-closable="false"
      ok-text="保存"
      cancel-text="取消"
      :confirm-loading="saving"
      destroy-on-close
      @ok="save"
    >
      <div v-if="loadingOptions" role="status">正在加载顺丰面单选项…</div>
      <Alert
        v-if="optionsFailed"
        class="mb-4"
        type="warning"
        message="顺丰面单选项加载失败"
      >
        <template #action>
          <Button size="small" @click="loadCreateOptions">重试</Button>
        </template>
      </Alert>
      <Form
        ref="formRef"
        :model="form"
        :disabled="saving || loadingOptions"
        layout="vertical"
        @submit.prevent="save"
      >
        <section aria-labelledby="shipping-card-details-title">
          <h3 id="shipping-card-details-title" class="section-title">
            月结卡与寄件资料
          </h3>
          <div class="field-grid">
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
          </div>
          <div class="field-grid">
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
          <section class="form-section" aria-label="默认寄件设置">
            <h4 class="section-title">默认寄件设置</h4>
            <Form.Item
              label="发货产品"
              name="serviceCode"
              :rules="[{ required: true, message: '请选择发货产品' }]"
            >
              <Radio.Group
                v-model:value="form.serviceCode"
                :options="SF_SHIPPING_PRODUCTS"
                name="shipping-product"
              />
            </Form.Item>
            <div class="field-grid">
              <Form.Item
                label="默认包裹重量（kg）"
                name="defaultWeightKg"
                :rules="[
                  {
                    required:
                      !!form.paperSpec && form.paperSpec !== savedPaper?.value,
                    message: '请输入默认包裹重量',
                  },
                  {
                    type: 'number',
                    min: 0.001,
                    max: 9999999.999,
                    message: '请输入有效包裹重量',
                  },
                ]"
              >
                <InputNumber
                  v-model:value="form.defaultWeightKg"
                  :min="0.001"
                  :max="9999999.999"
                  :precision="3"
                  placeholder="使用平台默认重量"
                  class="weight-input"
                />
              </Form.Item>
              <Form.Item label="面单纸张" name="paperSpec">
                <Select
                  v-model:value="form.paperSpec"
                  :options="paperOptions"
                  :disabled="supportedPapers.length === 0"
                  :placeholder="
                    supportedPapers.length
                      ? '使用平台默认纸张'
                      : '暂无可选顺丰面单模板'
                  "
                />
              </Form.Item>
            </div>
          </section>
          <section class="form-section" aria-label="售后退货设置">
            <h4 class="section-title">售后退货设置</h4>
            <p class="section-description">
              仅用于签收后新建的退货运单。当场拒收按原运单退回。
            </p>
            <div class="field-grid">
              <Form.Item
                label="退货新单产品"
                name="returnServiceCode"
                :rules="[{ required: true, message: '请选择退货新单产品' }]"
              >
                <Radio.Group
                  v-model:value="form.returnServiceCode"
                  :options="SF_RETURN_PRODUCTS"
                  name="return-product"
                />
              </Form.Item>
              <Form.Item label="退货地址" name="returnSameAsSender">
                <Select
                  v-model:value="returnDestination"
                  :options="returnDestinations"
                />
              </Form.Item>
            </div>
            <div v-if="!form.returnSameAsSender" class="field-grid">
              <Form.Item
                v-for="[key, label, max] in returnFields"
                :key="key"
                :name="key"
                :label="label"
                :rules="[
                  {
                    required: true,
                    whitespace: true,
                    message: `请填写${label}`,
                  },
                  ...(key === 'returnPhone'
                    ? [{ pattern: /^1[0-9]{10}$/, message: '请输入11位手机号' }]
                    : []),
                ]"
              >
                <Input v-model:value="form[key]" :maxlength="max" />
              </Form.Item>
            </div>
          </section>
        </section>
      </Form>
    </Modal>
  </Card>
</template>

<style scoped>
.field-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
}

.form-section {
  padding-top: 16px;
  border-top: 1px solid hsl(var(--border));
}

.section-title {
  margin-bottom: 8px;
  font-size: 15px;
  font-weight: 600;
}

.section-description {
  margin-bottom: 12px;
  color: hsl(var(--muted-foreground));
}

.field-grid :deep(.ant-form-item) {
  min-width: 0;
  margin-bottom: 16px;
}

.field-grid :deep(.weight-input) {
  width: 100%;
}

@media (max-width: 520px) {
  .field-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
