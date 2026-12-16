import type { VbenFormSchema } from '#/adapter/form';
import type { VxeTableGridOptions } from '#/adapter/vxe-table';
import type { MallCouponTemplateApi } from '#/api/mall/promotion/coupon/couponTemplate';

import {
  CommonStatusEnum,
  CouponTemplateTakeTypeEnum,
  CouponTemplateValidityTypeEnum,
  DICT_TYPE,
  PromotionDiscountTypeEnum,
  PromotionProductScopeEnum,
} from '@vben/constants';
import { getDictOptions } from '@vben/hooks';
import { convertToInteger, formatToFraction } from '@vben/utils';

import { z } from '#/adapter/form';
import { getRangePickerDefaultProps } from '#/utils';
import AppLinkInput from '#/views/mall/promotion/components/app-link-input/index.vue';

import {
  discountFormat,
  generalProductScopeOptions,
  remainedCountFormat,
  takeLimitCountFormat,
  totalCountFormat,
  validityTypeFormat,
} from '../formatter';

export interface ProductScopeFormValues {
  couponType?: number;
  generalProductScope?: number;
  productCategoryIds?: number | number[];
  productScope?: number;
  productScopeValues?: number[];
  productSpuIds?: number[];
}

export type CouponTemplateFormValues = Omit<
  Partial<MallCouponTemplateApi.CouponTemplate>,
  'discountLimitPrice' | 'discountPrice' | 'usePrice'
> & {
  discountLimitPrice?: number | string;
  discountPrice?: number | string;
  productCategoryIds?: number | number[];
  productSpuIds?: number[];
  stackingOptions?: Array<'canStack' | 'originalPriceOnly'>;
  usePrice?: number | string;
  validTimes?: Date[];
};

export interface CouponScopeChangeEvent {
  target: { value: null | number | undefined };
}

interface CouponScopeFormApi {
  setValues(values: CouponTemplateFormValues): Promise<unknown>;
}

interface CouponSubmitFormApi {
  getValues(): Promise<CouponTemplateFormValues>;
  validate(): Promise<{ valid: boolean }>;
}

interface CouponSubmitModalApi {
  close(): Promise<unknown>;
  lock(): void;
  unlock(): void;
}

interface CouponOpenFormApi {
  reset(options: { values: CouponTemplateFormValues }): Promise<unknown>;
  setValues(values: CouponTemplateFormValues): Promise<unknown>;
}

interface CouponOpenModalApi {
  getData(): unknown;
  lock(): void;
  unlock(): void;
}

type CouponTemplateLoadData = Partial<MallCouponTemplateApi.CouponTemplate> &
  Pick<
    MallCouponTemplateApi.CouponTemplate,
    'discountLimitPrice' | 'discountPrice' | 'usePrice'
  >;

export function createDefaultCouponFormData(): CouponTemplateFormValues {
  return {
    generalProductScope: 1,
    productCategoryIds: undefined,
    productScope: PromotionProductScopeEnum.ALL.scope,
    productSpuIds: [],
    stackingOptions: [],
  };
}

function normalizeIds(value: number | number[] | undefined): number[] {
  if (Array.isArray(value)) {
    return [...value];
  }
  return value === undefined ? [] : [value];
}

function isGeneralCoupon(values: ProductScopeFormValues) {
  return (
    values.productScope === PromotionProductScopeEnum.ALL.scope &&
    values.couponType !== 2
  );
}

function usesProductSelector(values: ProductScopeFormValues) {
  return (
    values.productScope === PromotionProductScopeEnum.SPU.scope ||
    (isGeneralCoupon(values) &&
      [2, 3].includes(values.generalProductScope ?? 1))
  );
}

/** Convert the active selector to the API's persisted scope shape. */
export function getProductScopeValues(
  values: ProductScopeFormValues,
): number[] {
  if (usesProductSelector(values)) {
    return [...(values.productSpuIds ?? [])];
  }
  if (values.productScope === PromotionProductScopeEnum.CATEGORY.scope) {
    return normalizeIds(values.productCategoryIds);
  }
  return [];
}

/** Expand the API scope shape into the fields rendered by the form. */
export function expandProductScopeValues<T extends ProductScopeFormValues>(
  values: T,
): T {
  const scopeValues = [...(values.productScopeValues ?? [])];
  return {
    ...values,
    generalProductScope: isGeneralCoupon(values)
      ? (values.generalProductScope ?? 1)
      : 1,
    productCategoryIds:
      values.productScope === PromotionProductScopeEnum.CATEGORY.scope
        ? scopeValues[0]
        : undefined,
    productSpuIds: usesProductSelector(values) ? scopeValues : [],
  } as T;
}

export function processCouponLoadData(
  data: CouponTemplateLoadData,
): CouponTemplateFormValues {
  const stackingOptions: NonNullable<
    CouponTemplateFormValues['stackingOptions']
  > = [];
  if (data.couponType !== 2 && !data.stackWithPromotion)
    stackingOptions.push('originalPriceOnly');
  if (data.canStack && supportsCouponStacking(data))
    stackingOptions.push('canStack');
  return expandProductScopeValues({
    ...data,
    stackingOptions,
    discountPrice: formatToFraction(data.discountPrice),
    discountPercent:
      data.discountPercent === undefined
        ? undefined
        : data.discountPercent / 10,
    discountLimitPrice: formatToFraction(data.discountLimitPrice),
    usePrice: formatToFraction(data.usePrice),
    validTimes:
      data.validStartTime && data.validEndTime
        ? [data.validStartTime, data.validEndTime]
        : [],
  });
}

function supportsCouponStacking(
  values: Pick<CouponTemplateFormValues, 'couponType' | 'discountType'>,
) {
  return (
    values.couponType === 2 ||
    values.discountType !== PromotionDiscountTypeEnum.PERCENT.type
  );
}

export function processCouponSubmitData(
  formValues: CouponTemplateFormValues,
): MallCouponTemplateApi.CouponTemplate {
  const { generalProductScope, stackingOptions = [], ...values } = formValues;
  const canStack =
    supportsCouponStacking(values) && stackingOptions.includes('canStack');
  return {
    ...values,
    ...(isGeneralCoupon(values)
      ? { generalProductScope: generalProductScope ?? 1 }
      : {}),
    canStack,
    stackLimit: canStack ? 3 : 1,
    stackWithPromotion:
      values.couponType === 2 || !stackingOptions.includes('originalPriceOnly'),
    newcomerOnly:
      formValues.takeType === CouponTemplateTakeTypeEnum.USER.type &&
      formValues.newcomerOnly === true,
    productScopeValues: getProductScopeValues(formValues),
    discountPrice: convertToInteger(formValues.discountPrice),
    discountPercent:
      formValues.discountPercent === undefined
        ? undefined
        : formValues.discountPercent * 10,
    discountLimitPrice: convertToInteger(formValues.discountLimitPrice),
    usePrice: convertToInteger(formValues.usePrice),
    validStartTime:
      formValues.validTimes?.length === 2
        ? formValues.validTimes[0]
        : undefined,
    validEndTime:
      formValues.validTimes?.length === 2
        ? formValues.validTimes[1]
        : undefined,
    totalCount:
      formValues.takeType === CouponTemplateTakeTypeEnum.USER.type
        ? formValues.totalCount
        : -1,
    takeLimitCount:
      formValues.takeType === CouponTemplateTakeTypeEnum.USER.type
        ? formValues.takeLimitCount
        : 1,
  } as MallCouponTemplateApi.CouponTemplate;
}

export function createCouponScopeChangeHandler(formApi: CouponScopeFormApi) {
  let pending = Promise.resolve();
  return (
    event: CouponScopeChangeEvent,
    field: 'generalProductScope' | 'productScope' = 'productScope',
  ) => {
    const value = event.target.value;
    const operation = pending
      .catch(() => undefined)
      .then(async () => {
        await formApi.setValues({
          ...(field === 'generalProductScope'
            ? { generalProductScope: value ?? 1 }
            : {
                generalProductScope: 1,
                productScope: value ?? PromotionProductScopeEnum.ALL.scope,
              }),
          productCategoryIds: undefined,
          productSpuIds: [],
        });
      });
    pending = operation;
    return operation;
  };
}

export async function submitCouponTemplateForm({
  createCouponTemplate,
  editingId,
  formApi,
  modalApi,
  onSuccess,
  updateCouponTemplate,
}: {
  createCouponTemplate: (
    data: MallCouponTemplateApi.CouponTemplate,
  ) => Promise<unknown>;
  editingId: number | undefined;
  formApi: CouponSubmitFormApi;
  modalApi: CouponSubmitModalApi;
  onSuccess: () => void;
  updateCouponTemplate: (
    data: MallCouponTemplateApi.CouponTemplate,
  ) => Promise<unknown>;
}) {
  const { valid } = await formApi.validate();
  if (!valid) return false;
  modalApi.lock();
  try {
    const data = processCouponSubmitData(await formApi.getValues());
    await (editingId ? updateCouponTemplate(data) : createCouponTemplate(data));
    await modalApi.close();
    onSuccess();
    return true;
  } finally {
    modalApi.unlock();
  }
}

export async function syncCouponTemplateFormOpen({
  formApi,
  getCouponTemplate,
  isOpen,
  modalApi,
  setEditingId,
}: {
  formApi: CouponOpenFormApi;
  getCouponTemplate: (id: number) => Promise<CouponTemplateLoadData>;
  isOpen: boolean;
  modalApi: CouponOpenModalApi;
  setEditingId: (id: number | undefined) => void;
}) {
  if (!isOpen) {
    setEditingId(undefined);
    await formApi.reset({ values: createDefaultCouponFormData() });
    return;
  }
  const data = modalApi.getData() as undefined | { id?: number };
  if (!data?.id) {
    setEditingId(undefined);
    await formApi.reset({ values: createDefaultCouponFormData() });
    return;
  }
  modalApi.lock();
  try {
    const result = await getCouponTemplate(data.id);
    setEditingId(result.id);
    await formApi.setValues(processCouponLoadData(result));
  } finally {
    modalApi.unlock();
  }
}

/** 新增/修改的表单 */
export function useFormSchema(
  onProductScopeChange?: (
    event: CouponScopeChangeEvent,
    field?: 'generalProductScope' | 'productScope',
  ) => Promise<void> | void,
): VbenFormSchema[] {
  return [
    {
      fieldName: 'id',
      component: 'Input',
      hide: true,
    },
    {
      fieldName: 'name',
      label: '优惠券名称',
      component: 'Input',
      componentProps: {
        placeholder: '请输入优惠券名称',
      },
      rules: 'required',
    },
    {
      fieldName: 'description',
      label: '优惠券描述',
      component: 'Textarea',
      componentProps: {
        placeholder: '请输入优惠券描述',
      },
    },
    {
      fieldName: 'useUrl',
      label: '使用跳转地址',
      component: AppLinkInput,
      componentProps: {
        placeholder: '不设置时跳转商品分类',
      },
    },
    {
      fieldName: 'productScope',
      label: '优惠券类型',
      component: 'RadioGroup',
      componentProps: {
        options: getDictOptions(DICT_TYPE.PROMOTION_PRODUCT_SCOPE, 'number'),
        onChange: async (event: CouponScopeChangeEvent) => {
          await onProductScopeChange?.(event);
        },
      },
      rules: 'required',
      defaultValue: PromotionProductScopeEnum.ALL.scope,
    },
    {
      fieldName: 'generalProductScope',
      label: '适用商品',
      component: 'RadioGroup',
      componentProps: {
        options: generalProductScopeOptions,
        onChange: async (event: CouponScopeChangeEvent) => {
          await onProductScopeChange?.(event, 'generalProductScope');
        },
      },
      defaultValue: 1,
      help: '仅适用商品的金额计入用券门槛并参与抵扣。',
      dependencies: {
        triggerFields: ['productScope', 'couponType'],
        resolve({ values }) {
          const { couponType, productScope } = values;
          return { if: isGeneralCoupon({ couponType, productScope }) };
        },
      },
      rules: 'required',
    },
    {
      fieldName: 'productSpuIds',
      label: '商品',
      component: 'Input',
      dependencies: {
        triggerFields: ['productScope', 'generalProductScope', 'couponType'],
        resolve({ values }) {
          const { couponType, generalProductScope, productScope } = values;
          return {
            show: usesProductSelector({
              couponType,
              generalProductScope,
              productScope,
            }),
          };
        },
      },
      // 商品编号以逗号分隔存入 product_scope_values，最多 500 个字符。
      rules: z
        .array(z.number())
        .min(1, '请至少选择一个商品')
        .refine(
          (ids) => ids.join(',').length <= 500,
          '选择的商品过多，请减少数量后重试',
        ),
    },
    {
      fieldName: 'productCategoryIds',
      label: '商品分类',
      component: 'Input',
      dependencies: {
        triggerFields: ['productScope'],
        resolve({ values }) {
          return {
            show:
              values.productScope === PromotionProductScopeEnum.CATEGORY.scope,
          };
        },
      },
      rules: 'required',
    },
    {
      fieldName: 'discountType',
      label: '优惠类型',
      component: 'RadioGroup',
      componentProps: {
        options: getDictOptions(DICT_TYPE.PROMOTION_DISCOUNT_TYPE, 'number'),
      },
      rules: 'required',
      defaultValue: PromotionDiscountTypeEnum.PRICE.type,
    },
    {
      fieldName: 'discountPrice',
      label: '优惠券面额',
      component: 'InputNumber',
      componentProps: {
        class: '!w-full',
        min: 0,
        precision: 2,
        placeholder: '请输入优惠金额，单位：元',
        addonAfter: '元',
      },
      dependencies: {
        triggerFields: ['discountType'],
        resolve({ values }) {
          return {
            show: values.discountType === PromotionDiscountTypeEnum.PRICE.type,
          };
        },
      },
      rules: 'required',
    },
    {
      fieldName: 'discountPercent',
      label: '优惠券折扣',
      component: 'InputNumber',
      componentProps: {
        class: '!w-full',
        min: 1,
        max: 9.9,
        precision: 1,
        placeholder: '优惠券折扣不能小于 1 折，且不可大于 9.9 折',
        addonAfter: '折',
      },
      dependencies: {
        triggerFields: ['discountType'],
        resolve({ values }) {
          return {
            show:
              values.discountType === PromotionDiscountTypeEnum.PERCENT.type,
          };
        },
      },
      rules: 'required',
    },
    {
      fieldName: 'discountLimitPrice',
      label: '最多优惠',
      component: 'InputNumber',
      componentProps: {
        class: '!w-full',
        min: 0,
        precision: 2,
        placeholder: '请输入最多优惠',
        addonAfter: '元',
      },
      dependencies: {
        triggerFields: ['discountType'],
        resolve({ values }) {
          return {
            show:
              values.discountType === PromotionDiscountTypeEnum.PERCENT.type,
          };
        },
      },
      rules: 'required',
    },
    {
      fieldName: 'couponType',
      component: 'Input',
      hide: true,
      defaultValue: 1,
    },
    // Register read-only rules so the form retains them when updating a template.
    { fieldName: 'exchangeSpuId', component: 'Input', hide: true },
    { fieldName: 'exchangeSkuId', component: 'Input', hide: true },
    {
      fieldName: 'stackingOptions',
      label: '优惠叠加设置',
      component: 'CheckboxGroup',
      componentProps: { class: 'flex flex-col items-start gap-3' },
      defaultValue: [],
      dependencies: {
        triggerFields: ['couponType', 'discountType'],
        resolve({ values }) {
          const couponType = values.couponType;
          const discountType = values.discountType;
          const options =
            couponType === 2
              ? []
              : [{ label: '仅原价购买时可用', value: 'originalPriceOnly' }];
          if (supportsCouponStacking({ couponType, discountType })) {
            options.push({ label: '优惠券可叠加使用', value: 'canStack' });
          }
          return { componentProps: { options } };
        },
      },
    },
    {
      fieldName: 'usePrice',
      label: '满多少元可以使用',
      component: 'InputNumber',
      componentProps: {
        class: '!w-full',
        min: 0,
        precision: 2,
        placeholder: '无门槛请设为 0',
        addonAfter: '元',
      },
      rules: 'required',
    },
    {
      fieldName: 'takeType',
      label: '发放规则',
      help: '普通优惠券可主动领取或由后台指定发放。新人券在注册时自动发放，无需领取。',
      component: 'RadioGroup',
      componentProps: {
        options: Object.values(CouponTemplateTakeTypeEnum).map(
          ({ name, type }) => ({ label: name, value: type }),
        ),
      },
      rules: 'required',
      defaultValue: CouponTemplateTakeTypeEnum.USER.type,
    },
    {
      fieldName: 'newcomerOnly',
      label: '新人专享',
      component: 'Switch',
      defaultValue: false,
      help: '仅普通优惠券可开启。开启后仅符合新人资格的用户可主动领取，也可投放到新人专区；后台仍可指定发放。',
      dependencies: {
        triggerFields: ['takeType'],
        resolve({ values }) {
          return {
            show: values.takeType === CouponTemplateTakeTypeEnum.USER.type,
          };
        },
      },
    },
    {
      fieldName: 'totalCount',
      label: '发放数量',
      component: 'InputNumber',
      componentProps: {
        class: '!w-full',
        min: -1,
        placeholder: '发放数量，没有之后不能领取或发放，-1 为不限制',
        addonAfter: '张',
      },
      dependencies: {
        triggerFields: ['takeType'],
        resolve({ values }) {
          return {
            show: values.takeType === CouponTemplateTakeTypeEnum.USER.type,
          };
        },
      },
      rules: 'required',
    },
    {
      fieldName: 'takeLimitCount',
      label: '每人限领个数',
      component: 'InputNumber',
      componentProps: {
        class: '!w-full',
        min: -1,
        placeholder: '设置为 -1 时，可无限领取',
        addonAfter: '张',
      },
      dependencies: {
        triggerFields: ['takeType'],
        resolve({ values }) {
          return {
            show: values.takeType === 1,
          };
        },
      },
      rules: 'required',
    },
    {
      fieldName: 'validityType',
      label: '有效期类型',
      component: 'RadioGroup',
      componentProps: {
        options: getDictOptions(
          DICT_TYPE.PROMOTION_COUPON_TEMPLATE_VALIDITY_TYPE,
          'number',
        ),
      },
      defaultValue: CouponTemplateValidityTypeEnum.DATE.type,
      rules: 'required',
    },
    {
      fieldName: 'validTimes',
      label: '固定日期',
      component: 'RangePicker',
      componentProps: {
        ...getRangePickerDefaultProps(),
        valueFormat: 'x',
      },
      dependencies: {
        triggerFields: ['validityType'],
        resolve({ values }) {
          return {
            show:
              values.validityType === CouponTemplateValidityTypeEnum.DATE.type,
          };
        },
      },
      rules: 'required',
    },
    {
      fieldName: 'fixedStartTerm',
      label: '领取日期',
      component: 'InputNumber',
      componentProps: {
        class: '!w-full',
        min: 0,
        placeholder: '第 0 为今天生效',
        addonBefore: '第',
        addonAfter: '天',
      },
      dependencies: {
        triggerFields: ['validityType'],
        resolve({ values }) {
          return {
            show:
              values.validityType === CouponTemplateValidityTypeEnum.TERM.type,
          };
        },
      },
      rules: 'required',
    },
    {
      fieldName: 'fixedEndTerm',
      component: 'InputNumber',
      componentProps: {
        class: '!w-full',
        min: 0,
        placeholder: '请输入结束天数',
        addonBefore: '至',
        addonAfter: '天有效',
      },
      dependencies: {
        triggerFields: ['validityType'],
        resolve({ values }) {
          return {
            show:
              values.validityType === CouponTemplateValidityTypeEnum.TERM.type,
          };
        },
      },
      rules: 'required',
    },
  ];
}

/** 列表的搜索表单 */
export function useGridFormSchema(): VbenFormSchema[] {
  return [
    {
      fieldName: 'name',
      label: '优惠券名称',
      component: 'Input',
      componentProps: {
        placeholder: '请输入优惠劵名',
        allowClear: true,
      },
    },
    {
      fieldName: 'discountType',
      label: '优惠类型',
      component: 'Select',
      componentProps: {
        placeholder: '请选择优惠类型',
        allowClear: true,
        options: getDictOptions(DICT_TYPE.PROMOTION_DISCOUNT_TYPE, 'number'),
      },
    },
    {
      fieldName: 'status',
      label: '优惠券状态',
      component: 'Select',
      componentProps: {
        placeholder: '请选择优惠券状态',
        allowClear: true,
        options: getDictOptions(DICT_TYPE.COMMON_STATUS, 'number'),
      },
    },
    {
      fieldName: 'createTime',
      label: '创建时间',
      component: 'RangePicker',
      componentProps: {
        ...getRangePickerDefaultProps(),
        allowClear: true,
      },
    },
  ];
}

/** 列表的字段 */
export function useGridColumns(
  onStatusChange?: (
    newStatus: number,
    row: MallCouponTemplateApi.CouponTemplate,
  ) => PromiseLike<boolean | undefined>,
): VxeTableGridOptions['columns'] {
  return [
    {
      field: 'name',
      title: '优惠券名称',
      minWidth: 140,
    },
    {
      field: 'productScope',
      title: '类型',
      minWidth: 130,
      cellRender: {
        name: 'CellDict',
        props: { type: DICT_TYPE.PROMOTION_PRODUCT_SCOPE },
      },
    },
    {
      field: 'discountType',
      title: '优惠',
      minWidth: 110,
      cellRender: {
        name: 'CellDict',
        props: { type: DICT_TYPE.PROMOTION_DISCOUNT_TYPE },
      },
    },
    {
      field: 'discountPrice',
      title: '优惠力度',
      minWidth: 110,
      formatter: ({ row }) => {
        return discountFormat(row);
      },
    },
    {
      field: 'takeType',
      title: '发放规则',
      minWidth: 100,
      formatter: ({ row }) =>
        Object.values(CouponTemplateTakeTypeEnum).find(
          ({ type }) => type === row.takeType,
        )?.name || '-',
    },
    {
      field: 'validityType',
      title: '使用时间',
      minWidth: 180,
      formatter: ({ row }) => {
        return validityTypeFormat(row);
      },
    },
    {
      field: 'totalCount',
      title: '发放数量',
      minWidth: 100,
      formatter: ({ row }) => {
        return totalCountFormat(row);
      },
    },
    {
      field: 'remainedCount',
      title: '剩余数量',
      minWidth: 100,
      formatter: ({ row }) => {
        return remainedCountFormat(row);
      },
    },
    {
      field: 'takeLimitCount',
      title: '领取上限',
      minWidth: 100,
      formatter: ({ row }) => {
        return takeLimitCountFormat(row);
      },
    },
    {
      field: 'status',
      title: '状态',
      minWidth: 100,
      align: 'center',
      cellRender: {
        attrs: { beforeChange: onStatusChange },
        name: 'CellSwitch',
        props: {
          checkedValue: CommonStatusEnum.ENABLE,
          unCheckedValue: CommonStatusEnum.DISABLE,
        },
      },
    },
    {
      field: 'createTime',
      title: '创建时间',
      minWidth: 180,
      formatter: 'formatDateTime',
    },
    {
      title: '操作',
      width: 120,
      fixed: 'right',
      slots: { default: 'actions' },
    },
  ];
}
