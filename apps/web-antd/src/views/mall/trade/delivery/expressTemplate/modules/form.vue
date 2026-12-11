<script lang="ts" setup>
import type { MallDeliveryExpressTemplateApi } from '#/api/mall/trade/delivery/expressTemplate';
import type { ShippingCard } from '#/api/mall/trade/logistics/shipping-card';
import type { SystemAreaApi } from '#/api/system/area';

import { computed, onMounted, ref } from 'vue';

import { useVbenModal } from '@vben/common-ui';
import { cloneDeep, fenToYuan, yuanToFen } from '@vben/utils';

import { Alert, Button, message, Select } from 'ant-design-vue';

import { useVbenForm } from '#/adapter/form';
import {
  createDeliveryExpressTemplate,
  getDeliveryExpressTemplate,
  updateDeliveryExpressTemplate,
} from '#/api/mall/trade/delivery/expressTemplate';
import {
  confirmMerchantShippingCard,
  confirmShippingCard,
  getMerchantShippingCards,
  getShippingCards,
} from '#/api/mall/trade/logistics/shipping-card';
import {
  createMerchantTemplate,
  getMerchantTemplate,
  getMerchantTemplateAreas,
  updateMerchantTemplate,
} from '#/api/merchant/express-template';
import { getAreaTree } from '#/api/system/area';
import { $t } from '#/locales';

import { useFormSchema } from '../data';
import ChargeItemForm from './charge-item-form.vue';
import FreeItemForm from './free-item-form.vue';

const props = defineProps<{ merchantConsole?: boolean }>();
const emit = defineEmits(['success']);
const formData = ref<MallDeliveryExpressTemplateApi.DeliveryExpressTemplate>();
const chargeMode = ref(1);
const chargeItemFormRef = ref<InstanceType<typeof ChargeItemForm>>();
const freeItemFormRef = ref<InstanceType<typeof FreeItemForm>>();
const areaTree = ref<SystemAreaApi.Area[]>([]);

const merchantId = ref<number>();
const cards = ref<ShippingCard[]>([]);
const loadingCards = ref(false);
const cardError = ref('');
const confirming = ref(false);
let generation = 0;
async function loadCards() {
  const owner = merchantId.value;
  const version = ++generation;
  cards.value = [];
  cardError.value = '';
  confirming.value = false;
  loadingCards.value = !!owner || !!props.merchantConsole;
  if (!props.merchantConsole && !owner) return;
  try {
    const rows = props.merchantConsole
      ? await getMerchantShippingCards()
      : await getShippingCards(owner!);
    if (version === generation) cards.value = rows;
  } catch {
    if (version === generation) cardError.value = '月结卡加载失败';
  } finally {
    if (version === generation) loadingCards.value = false;
  }
}
async function chooseCard(id: unknown) {
  if (typeof id !== 'number') return;
  const owner = merchantId.value;
  if ((!owner && !props.merchantConsole) || confirming.value) return;
  const version = generation;
  confirming.value = true;
  cardError.value = '';
  await formApi.setFieldValue('billingCardId', undefined);
  try {
    const result = props.merchantConsole
      ? await confirmMerchantShippingCard(id)
      : await confirmShippingCard(owner!, id);
    if (generation !== version) return;
    if (result.status === 'VERIFIED')
      await formApi.setFieldValue('billingCardId', id);
    else
      cardError.value =
        result.verificationMessage || '月结卡授权尚未确认，请重试';
  } catch {
    if (generation === version)
      cardError.value = '顺丰授权确认失败，请重新选择月结卡';
  } finally {
    if (generation === version) confirming.value = false;
  }
}

const getTitle = computed(() => {
  return formData.value?.id
    ? $t('ui.actionTitle.edit', ['快递模板'])
    : $t('ui.actionTitle.create', ['快递模板']);
});

const [Form, formApi] = useVbenForm({
  commonConfig: {
    componentProps: {
      class: 'w-full',
    },
    labelWidth: 120,
  },
  wrapperClass: 'grid-cols-3',
  layout: 'vertical',
  schema: useFormSchema(props.merchantConsole).filter(
    (field) => !props.merchantConsole || field.fieldName !== 'merchantId',
  ),
  showDefaultActions: false,
  handleValuesChange: (values, changedFields) => {
    if (
      !props.merchantConsole &&
      changedFields.includes('merchantId') &&
      merchantId.value !== values.merchantId
    ) {
      merchantId.value = values.merchantId;
      void formApi.setFieldValue('billingCardId', undefined);
      void loadCards();
    }
    // 目的：触发子表单的 columns 变化
    if (changedFields.includes('chargeMode')) {
      chargeMode.value = values.chargeMode;
    }
  },
});

/** 更新运费设置 */
const handleUpdateCharges = async (
  charges: MallDeliveryExpressTemplateApi.DeliveryExpressTemplateCharge[],
) => {
  formData.value =
    await formApi.getValues<MallDeliveryExpressTemplateApi.DeliveryExpressTemplate>();
  formData.value.charges = charges;
  await formApi.setValues({
    charges,
  });
};

/** 更新包邮设置 */
const handleUpdateFrees = async (
  frees: MallDeliveryExpressTemplateApi.DeliveryExpressTemplateFree[],
) => {
  formData.value =
    await formApi.getValues<MallDeliveryExpressTemplateApi.DeliveryExpressTemplate>();
  formData.value.frees = frees;
  await formApi.setValues({
    frees,
  });
};

/** 创建或更新快递模板 */
const [Modal, modalApi] = useVbenModal({
  async onConfirm() {
    if (loadingCards.value || confirming.value) return;
    const { valid } = await formApi.validate();
    if (!valid) {
      return;
    }
    const chargeFormInstance = Array.isArray(chargeItemFormRef.value)
      ? chargeItemFormRef.value[0]
      : chargeItemFormRef.value;
    const freeFormInstance = Array.isArray(freeItemFormRef.value)
      ? freeItemFormRef.value[0]
      : freeItemFormRef.value;
    try {
      chargeFormInstance.validate();
      freeFormInstance.validate();
    } catch (error: any) {
      message.error(error.message || '子表单验证失败');
      return;
    }

    modalApi.lock();
    try {
      const data = cloneDeep(
        await formApi.getValues(),
      ) as MallDeliveryExpressTemplateApi.DeliveryExpressTemplate;
      if (props.merchantConsole) {
        const card = cards.value.find((item) => item.id === data.billingCardId);
        if (!card?.merchantId) {
          message.warning('请选择本商家的寄件月结卡');
          return;
        }
        data.merchantId = card.merchantId;
      }
      // 转换金额单位
      data.charges?.forEach(
        (
          item: MallDeliveryExpressTemplateApi.DeliveryExpressTemplateCharge,
        ) => {
          item.startPrice = yuanToFen(item.startPrice);
          item.extraPrice = yuanToFen(item.extraPrice);
        },
      );
      data.frees?.forEach(
        (item: MallDeliveryExpressTemplateApi.DeliveryExpressTemplateFree) => {
          item.freePrice = yuanToFen(item.freePrice);
        },
      );
      const create = props.merchantConsole
        ? createMerchantTemplate
        : createDeliveryExpressTemplate;
      const update = props.merchantConsole
        ? updateMerchantTemplate
        : updateDeliveryExpressTemplate;
      await (formData.value?.id ? update(data) : create(data));
      // 关闭并提示
      await modalApi.close();
      emit('success');
      message.success($t('ui.actionMessage.operationSuccess'));
    } finally {
      modalApi.unlock();
    }
  },
  async onOpenChange(isOpen: boolean) {
    if (!isOpen) {
      formData.value = undefined;
      chargeMode.value = 1;
      merchantId.value = undefined;
      generation++;
      cards.value = [];
      return;
    }
    // 加载数据
    const data =
      modalApi.getData() as MallDeliveryExpressTemplateApi.DeliveryExpressTemplate;
    if (!data || !data.id) {
      if (props.merchantConsole) await loadCards();
      return;
    }
    modalApi.lock();
    try {
      formData.value = await (
        props.merchantConsole ? getMerchantTemplate : getDeliveryExpressTemplate
      )(data.id);
      merchantId.value = formData.value.merchantId;
      void loadCards();
      chargeMode.value = formData.value.chargeMode;
      // 转换金额单位
      formData.value.charges?.forEach(
        (
          item: MallDeliveryExpressTemplateApi.DeliveryExpressTemplateCharge,
        ) => {
          item.startPrice = Number.parseFloat(fenToYuan(item.startPrice));
          item.extraPrice = Number.parseFloat(fenToYuan(item.extraPrice));
        },
      );
      formData.value.frees?.forEach(
        (item: MallDeliveryExpressTemplateApi.DeliveryExpressTemplateFree) => {
          item.freePrice = Number.parseFloat(fenToYuan(item.freePrice));
        },
      );
      // 设置到 values
      await formApi.setValues(formData.value);
    } finally {
      modalApi.unlock();
    }
  },
});

/** 初始化 */
onMounted(async () => {
  areaTree.value = await (
    props.merchantConsole ? getMerchantTemplateAreas : getAreaTree
  )();
});
</script>

<template>
  <Modal class="w-1/2" :title="getTitle">
    <Form class="mx-3">
      <template #billingCardId="{ componentProps }">
        <div>
          <Select
            :value="componentProps.value"
            class="w-full"
            show-search
            option-filter-prop="label"
            :disabled="
              (!merchantConsole && !merchantId) || confirming || loadingCards
            "
            :loading="loadingCards || confirming"
            :placeholder="
              merchantConsole || merchantId
                ? '选择并向顺丰确认授权'
                : '请先选择所属商家'
            "
            :options="
              cards.map((card) => ({
                value: card.id,
                label: [
                  card.name,
                  card.maskedMonthlyCard,
                  card.senderCity,
                  card.status === 'VERIFIED' ? '已授权' : '待确认',
                ]
                  .filter(Boolean)
                  .join(' · '),
              }))
            "
            @update:value="chooseCard"
          />
          <Alert v-if="cardError" type="warning" :message="cardError">
            <template #action>
              <Button size="small" @click="loadCards">刷新</Button>
            </template>
          </Alert>
        </div>
      </template>
      <template #charges>
        <ChargeItemForm
          ref="chargeItemFormRef"
          :items="formData?.charges"
          :charge-mode="chargeMode"
          :area-tree="areaTree"
          @update:items="handleUpdateCharges"
        />
      </template>
      <template #frees>
        <FreeItemForm
          ref="freeItemFormRef"
          :items="formData?.frees"
          :charge-mode="chargeMode"
          :area-tree="areaTree"
          @update:items="handleUpdateFrees"
        />
      </template>
    </Form>
  </Modal>
</template>
