import type { VbenFormSchema } from '#/adapter/form';

import { DICT_TYPE } from '@vben/constants';
import { getDictOptions } from '@vben/hooks';

export const schema: VbenFormSchema[] = [
  {
    component: 'Input',
    fieldName: 'id',
    hide: true,
  },
  {
    component: 'Input',
    fieldName: 'type',
    hide: true,
    defaultValue: 'afterSale',
  },
  {
    fieldName: 'kefuType',
    label: '客服模式',
    component: 'RadioGroup',
    componentProps: {
      options: [
        { label: '通用聊天客服', value: 1 },
        { label: '图片弹框客服', value: 2 },
      ],
      buttonStyle: 'solid',
      optionType: 'button',
    },
    rules: 'required',
    dependencies: {
      triggerFields: ['type'],
      resolve({ values }) {
        return {
          show: values.type === 'kefu',
        };
      },
    },
    help: '通用聊天客服进入在线客服会话，图片弹框客服展示上传的二维码或联系人图片',
  },
  {
    fieldName: 'kefuWechatQrCodeUrl',
    label: '客服图片',
    component: 'ImageUpload',
    componentProps: {
      maxNumber: 1,
      placeholder: '请上传企微二维码或企微联系人图片',
    },
    dependencies: {
      triggerFields: ['type', 'kefuType'],
      resolve({ values }) {
        return {
          show: values.type === 'kefu' && values.kefuType === 2,
        };
      },
    },
    rules: 'required',
    help: '建议上传企微二维码或企微联系人图片，用户将在小程序中长按识别',
  },
  {
    fieldName: 'afterSaleFastRefundEnabled',
    label: '未发货快速退款',
    component: 'Switch',
    dependencies: {
      triggerFields: ['type'],
      resolve({ values }) {
        return {
          show: values.type === 'afterSale',
        };
      },
    },
    help: '开启后，未发货/待发货订单的仅退款申请将自动审核并发起退款；已发货订单及退货退款申请仍需人工审核。',
  },
  {
    fieldName: 'afterSaleRefundReasons',
    label: '退款理由',
    component: 'Select',
    componentProps: {
      mode: 'tags',
      placeholder: '请直接输入退款理由',
      class: 'w-full',
    },
    dependencies: {
      triggerFields: ['type'],
      resolve({ values }) {
        return {
          show: values.type === 'afterSale',
        };
      },
    },
  },
  {
    fieldName: 'afterSaleReturnReasons',
    label: '退货理由',
    component: 'Select',
    componentProps: {
      mode: 'tags',
      placeholder: '请直接输入退货理由',
    },
    dependencies: {
      triggerFields: ['type'],
      resolve({ values }) {
        return {
          show: values.type === 'afterSale',
        };
      },
    },
  },
  {
    fieldName: 'deliveryExpressFreeEnabled',
    label: '启用包邮',
    component: 'Switch',
    rules: 'required',
    dependencies: {
      triggerFields: ['type'],
      resolve({ values }) {
        return {
          show: values.type === 'delivery',
        };
      },
    },
    help: '商城是否启用全场包邮',
  },
  {
    fieldName: 'deliveryExpressFreePrice',
    label: '满额包邮',
    component: 'InputNumber',
    componentProps: {
      class: '!w-full',
      min: 0,
      precision: 2,
      placeholder: '请输入满额包邮金额',
    },
    rules: 'required',
    dependencies: {
      triggerFields: ['type'],
      resolve({ values }) {
        return {
          show: values.type === 'delivery',
        };
      },
    },
    help: '商城商品满多少金额即可包邮，单位：元',
  },
  {
    fieldName: 'deliveryPickUpEnabled',
    label: '启用门店自提',
    component: 'Switch',
    rules: 'required',
    dependencies: {
      triggerFields: ['type'],
      resolve({ values }) {
        return {
          show: values.type === 'delivery',
        };
      },
    },
  },
  {
    fieldName: 'deliveryShippingNotice',
    label: '运费提醒',
    component: 'Textarea',
    componentProps: {
      maxlength: 1000,
      placeholder:
        '因打包时预估运费和快递实际收取费用存在差异，若多收取了运费，请联系小助理退还多余的运费。',
    },
    dependencies: {
      triggerFields: ['type'],
      resolve({ values }) {
        return {
          show: values.type === 'delivery',
        };
      },
    },
    help: '留空时不在结算页显示，最多 1000 个字符',
  },
  {
    fieldName: 'brokerageEnabled',
    label: '启用分佣',
    component: 'Switch',
    help: '商城是否开启分销模式',
    dependencies: {
      triggerFields: ['type'],
      resolve({ values }) {
        return {
          show: values.type === 'brokerage',
        };
      },
    },
  },
  {
    fieldName: 'brokerageEnabledCondition',
    label: '分佣模式',
    component: 'RadioGroup',
    componentProps: {
      options: getDictOptions(DICT_TYPE.BROKERAGE_ENABLED_CONDITION, 'number'),
      buttonStyle: 'solid',
      optionType: 'button',
    },
    rules: 'required',
    dependencies: {
      triggerFields: ['type'],
      resolve({ values }) {
        return {
          show: values.type === 'brokerage',
        };
      },
    },
    help: '人人分销：每个用户都可以成为推广员 \n 指定分销：仅可在后台手动设置推广员',
  },
  {
    fieldName: 'brokerageBindMode',
    label: '分销关系绑定',
    component: 'RadioGroup',
    componentProps: {
      options: getDictOptions(DICT_TYPE.BROKERAGE_BIND_MODE, 'number'),
      buttonStyle: 'solid',
      optionType: 'button',
    },
    rules: 'required',
    dependencies: {
      triggerFields: ['type'],
      resolve({ values }) {
        return {
          show: values.type === 'brokerage',
        };
      },
    },
    help: '首次绑定：只要用户没有推广人，随时都可以绑定推广关系 \n 注册绑定：只有新用户注册时或首次进入系统时才可以绑定推广关系',
  },
  {
    fieldName: 'brokeragePosterUrls',
    label: '分销海报图',
    component: 'ImageUpload',
    componentProps: {
      maxNumber: 9,
    },
    dependencies: {
      triggerFields: ['type'],
      resolve({ values }) {
        return {
          show: values.type === 'brokerage',
        };
      },
    },
    help: '个人中心分销海报图片，建议尺寸 600x1000',
  },
  {
    fieldName: 'brokerageFirstPercent',
    label: '一级返佣比例（%）',
    component: 'InputNumber',
    componentProps: {
      class: '!w-full',
      min: 0,
      max: 100,
      placeholder: '请输入一级返佣比例',
    },
    rules: 'required',
    dependencies: {
      triggerFields: ['type'],
      resolve({ values }) {
        return {
          show: values.type === 'brokerage',
        };
      },
    },
    help: '订单交易成功后给推广人返佣的百分比',
  },
  {
    fieldName: 'brokerageSecondPercent',
    label: '二级返佣比例（%）',
    component: 'InputNumber',
    componentProps: {
      class: '!w-full',
      min: 0,
      max: 100,
      placeholder: '请输入二级返佣比例',
    },
    rules: 'required',
    dependencies: {
      triggerFields: ['type'],
      resolve({ values }) {
        return {
          show: values.type === 'brokerage',
        };
      },
    },
    help: '订单交易成功后给推广人的推荐人返佣的百分比',
  },
  {
    fieldName: 'brokerageFrozenDays',
    label: '佣金冻结天数',
    component: 'InputNumber',
    componentProps: {
      class: '!w-full',
      min: 0,
      placeholder: '请输入佣金冻结天数',
    },
    rules: 'required',
    dependencies: {
      triggerFields: ['type'],
      resolve({ values }) {
        return {
          show: values.type === 'brokerage',
        };
      },
    },
    help: '防止用户退款，佣金被提现了，所以需要设置佣金冻结时间，单位：天',
  },
  {
    fieldName: 'brokerageWithdrawMinPrice',
    label: '提现最低金额（元）',
    component: 'InputNumber',
    componentProps: {
      class: '!w-full',
      min: 0,
      precision: 2,
      placeholder: '请输入提现最低金额',
    },
    rules: 'required',
    dependencies: {
      triggerFields: ['type'],
      resolve({ values }) {
        return {
          show: values.type === 'brokerage',
        };
      },
    },
    help: '用户提现最低金额限制，单位：元',
  },
  {
    fieldName: 'brokerageWithdrawFeePercent',
    label: '提现手续费（%）',
    component: 'InputNumber',
    componentProps: {
      class: '!w-full',
      min: 0,
      max: 100,
      precision: 2,
      placeholder: '请输入提现手续费百分比',
    },
    rules: 'required',
    dependencies: {
      triggerFields: ['type'],
      resolve({ values }) {
        return {
          show: values.type === 'brokerage',
        };
      },
    },
    help: '提现手续费百分比，范围 0-100，0 为无提现手续费。例：设置 10，即收取 10% 手续费，提现10 元，到账 9 元，1 元手续费',
  },
  {
    fieldName: 'brokerageWithdrawTypes',
    label: '提现方式',
    component: 'CheckboxGroup',
    componentProps: {
      options: getDictOptions(DICT_TYPE.BROKERAGE_WITHDRAW_TYPE, 'number'),
    },
    rules: 'required',
    dependencies: {
      triggerFields: ['type'],
      resolve({ values }) {
        return {
          show: values.type === 'brokerage',
        };
      },
    },
    help: '商城开通提现的付款方式',
  },
];
