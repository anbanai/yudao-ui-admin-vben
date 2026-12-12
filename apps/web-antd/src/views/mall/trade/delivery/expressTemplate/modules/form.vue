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
type TemplateFormValues = Omit<
  MallDeliveryExpressTemplateApi.DeliveryExpressTemplate,
  'id'
> & { id?: number };
const formData = ref<TemplateFormValues>();
const copying = ref(false);
const chargeMode = ref(1);
const chargeItemFormRef = ref<InstanceType<typeof ChargeItemForm>>();
const freeItemFormRef = ref<InstanceType<typeof FreeItemForm>>();
const areaTree = ref<SystemAreaApi.Area[]>([]);

const merchantId = ref<number>();
const cards = ref<ShippingCard[]>([]);
const loadingCards = ref(false);
const cardError = ref('');
let generation = 0;
async function loadCards() {
  const owner = merchantId.value;
  const version = ++generation;
  cards.value = [];
  cardError.value = '';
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
  if ((!owner && !props.merchantConsole) || loadingCards.value) return;
  cardError.value = '';
  await formApi.setFieldValue('billingCardId', id);
}

const getTitle = computed(() => {
  if (copying.value) return '复制快递模板';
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
  formData.value = await formApi.getValues<TemplateFormValues>();
  formData.value.charges = charges;
  await formApi.setValues({
    charges,
  });
};

/** 更新包邮设置 */
const handleUpdateFrees = async (
  frees: MallDeliveryExpressTemplateApi.DeliveryExpressTemplateFree[],
) => {
  formData.value = await formApi.getValues<TemplateFormValues>();
  formData.value.frees = frees;
  await formApi.setValues({
    frees,
  });
};

/** 创建或更新快递模板 */
const [Modal, modalApi] = useVbenModal({
  async onConfirm() {
    if (loadingCards.value) return;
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
      const card = cards.value.find((item) => item.id === data.billingCardId);
      if (card?.shippingDetailsComplete === false) {
        message.warning('请先补全月结卡的寄件资料和默认工作站');
        return;
      }
      if (props.merchantConsole) {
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
      copying.value = false;
      chargeMode.value = 1;
      merchantId.value = undefined;
      generation++;
      cards.value = [];
      return;
    }
    // 加载数据
    const data = modalApi.getData() as
      | undefined
      | {
          copy?: boolean;
          id?: number;
        };
    copying.value = !!data?.copy;
    if (!data || !data.id) {
      if (!props.merchantConsole) {
        formApi.updateSchema([
          { fieldName: 'merchantId', componentProps: { disabled: false } },
        ]);
      }
      if (props.merchantConsole) await loadCards();
      return;
    }
    modalApi.lock();
    try {
      formData.value = cloneDeep(
        await (
          props.merchantConsole
            ? getMerchantTemplate
            : getDeliveryExpressTemplate
        )(data.id),
      );
      if (copying.value) {
        formData.value.id = undefined;
        formData.value.name += '（副本）';
        formData.value.productCount = undefined;
        formData.value.charges?.forEach((rule) => {
          rule.id = undefined;
        });
        formData.value.frees?.forEach((rule) => {
          rule.id = undefined;
        });
      }
      if (!props.merchantConsole) {
        formApi.updateSchema([
          {
            fieldName: 'merchantId',
            componentProps: {
              disabled:
                !copying.value && typeof formData.value.merchantId === 'number',
            },
          },
        ]);
      }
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
    <Alert
      v-if="copying"
      class="mx-3 mb-3"
      type="info"
      message="将创建独立的运费模板。请选择所属商家和寄件月结卡，保存后可在商品中选择新模板。"
    />
    <Form class="mx-3">
      <template #billingCardId="{ componentProps }">
        <div>
          <Alert
            class="mb-2"
            type="info"
            message="授权核验为可选项，可在月结卡列表手动核验。未核验也可配置和使用，实际出单仍由顺丰校验月结卡。"
          />
          <Select
            :value="componentProps.value"
            class="w-full"
            show-search
            option-filter-prop="label"
            :disabled="(!merchantConsole && !merchantId) || loadingCards"
            :loading="loadingCards"
            :placeholder="
              merchantConsole || merchantId
                ? '选择寄件月结卡'
                : '请先选择所属商家'
            "
            :options="
              cards.map((card) => ({
                value: card.id,
                disabled: card.shippingDetailsComplete === false,
                label: [
                  card.name,
                  card.maskedMonthlyCard,
                  card.senderCity,
                  card.status === 'VERIFIED' ? '已授权' : '待确认',
                  card.shippingDetailsComplete === false
                    ? '请补全寄件资料和默认工作站'
                    : '',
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
