import type { VbenFormSchema } from '#/adapter/form';

/**
 * 易宝渠道只保存平台级配置；密钥字段按易宝提供的原文填写。
 */
export function createYeepayChannelFormSchema(): VbenFormSchema[] {
  return [
    {
      label: 'AppKey',
      fieldName: 'config.appKeyRef',
      component: 'Input',
      rules: 'required',
      help: '填写易宝提供的 AppKey 原文。',
      componentProps: { placeholder: '请输入 AppKey 原文' },
    },
    {
      label: '平台私钥',
      fieldName: 'config.privateKeyRef',
      component: 'Textarea',
      rules: 'required',
      help: '填写平台商户私钥原文。',
      componentProps: {
        placeholder: '请输入平台私钥原文',
        rows: 5,
      },
    },
    {
      label: '易宝平台公钥',
      fieldName: 'config.publicKeyRef',
      component: 'Textarea',
      help: '填写易宝平台公钥原文，与平台证书二选一。',
      componentProps: {
        placeholder: '请输入易宝平台公钥原文',
        rows: 5,
      },
    },
    {
      label: '易宝证书引用',
      fieldName: 'config.publicCertificateRef',
      component: 'Input',
      help: '使用证书验签时填写，与公钥引用二选一。',
      componentProps: { placeholder: 'env://YEEPAY_PLATFORM_CERTIFICATE' },
    },
    {
      label: 'YOP 网关地址',
      fieldName: 'config.serverUrl',
      component: 'Input',
      rules: 'required',
      componentProps: {
        placeholder: 'https://openapi.yeepay.com/yop-center',
      },
    },
    {
      label: 'YOS 文件/账单地址',
      fieldName: 'config.yosServerUrl',
      component: 'Input',
      rules: 'required',
      componentProps: {
        placeholder: 'https://yos.yeepay.com/yop-center',
      },
    },
    {
      label: 'SDK 环境',
      fieldName: 'config.sdkEnv',
      component: 'RadioGroup',
      rules: 'required',
      componentProps: {
        options: [
          { value: 'prod', label: '生产' },
          { value: 'qa', label: '测试' },
        ],
        buttonStyle: 'solid',
        optionType: 'button',
      },
    },
    {
      label: '签名证书类型',
      fieldName: 'config.signingCertType',
      component: 'RadioGroup',
      rules: 'required',
      componentProps: {
        options: [
          { value: 'RSA2048', label: 'RSA2048' },
          { value: 'SM2', label: 'SM2' },
        ],
        buttonStyle: 'solid',
        optionType: 'button',
      },
    },
    {
      label: '平台证书序列号',
      fieldName: 'config.platformCertSerialNo',
      component: 'Input',
      help: 'SM2 或证书验签场景填写易宝平台证书序列号；RSA 公钥验签可留空。',
      componentProps: { placeholder: '请输入平台证书序列号' },
      dependencies: {
        triggerFields: ['config'],
        resolve({ values }) {
          return {
            show: values?.config?.signingCertType === 'SM2',
          };
        },
      },
    },
    {
      label: '平台主商编',
      fieldName: 'config.parentMerchantNo',
      component: 'Input',
      rules: 'required',
      componentProps: { placeholder: '请输入易宝平台主商编' },
    },
    {
      label: '微信小程序 AppID',
      fieldName: 'config.appId',
      component: 'Input',
      rules: 'required',
      help: '仅配置平台商；下级商户绑定茶引力小程序 AppID 后使用同一 AppID 拉起支付。',
      componentProps: { placeholder: '请输入平台统一微信小程序 AppID' },
    },
    {
      label: '微信发货资金管控',
      fieldName: 'config.orderShippingManaged',
      component: 'Switch',
      help: '在该支付渠道开通易宝订单发货资金管控后启用。',
      componentProps: {
        checkedChildren: '已启用',
        unCheckedChildren: '已关闭',
      },
    },
    {
      label: '微信支付单号报文字段',
      fieldName: 'config.wechatTransactionIdField',
      component: 'Input',
      help: '填写联调确认的易宝报文字段名，该字段应返回微信支付单号。',
      componentProps: { placeholder: '请输入已核实的字段名' },
    },
    {
      label: '资金处理方式',
      fieldName: 'config.fundProcessType',
      component: 'RadioGroup',
      rules: 'required',
      componentProps: {
        options: [{ value: 'DELAY_SETTLE', label: '延迟结算后异步分账' }],
        buttonStyle: 'solid',
        optionType: 'button',
      },
    },
    {
      label: '平台技术服务费比例（%）',
      fieldName: 'config.platformDivideProportion',
      component: 'InputNumber',
      rules: 'required',
      help: '按比例分账给平台；默认 1%，例如填写 0.6 表示 0.6%。',
      componentProps: { class: '!w-full', min: 0.01, max: 100, precision: 2 },
    },
    {
      label: '入网角色',
      fieldName: 'config.businessRole',
      component: 'Input',
      rules: 'required',
      componentProps: { placeholder: 'SETTLED_MERCHANT' },
    },
    {
      label: '分账权限',
      fieldName: 'config.sharePermission',
      component: 'Input',
      rules: 'required',
      componentProps: { placeholder: 'SHARE' },
    },
    {
      label: '资金归还权限',
      fieldName: 'config.divideBackPermission',
      component: 'Input',
      rules: 'required',
      componentProps: { placeholder: 'EASYSHARE_BACK_MERCHANT' },
    },
    {
      label: '全额分账保障已确认',
      fieldName: 'config.fullAmountDivideConfirmed',
      component: 'Switch',
      help: '未完成易宝手续费承担/补贴联调前必须保持关闭。',
      componentProps: {
        checkedChildren: '已确认',
        unCheckedChildren: '未确认',
      },
    },
    {
      label: '手续费承担方式',
      fieldName: 'config.feeBearerMode',
      component: 'RadioGroup',
      rules: 'required',
      componentProps: {
        options: [
          { value: 'PLATFORM_FEE_ACCOUNT', label: '平台费用账户承担' },
          { value: 'FULL_SUBSIDY_PROMOTION', label: '易宝全额补贴' },
        ],
        buttonStyle: 'solid',
        optionType: 'button',
      },
    },
    {
      label: '全额补贴活动号',
      fieldName: 'config.feeSubsidyPromotionNo',
      component: 'Input',
      help: '仅在选择全额补贴时填写易宝确认的活动号。',
      componentProps: { placeholder: '请输入 feeSubsidyPromotionNo' },
      dependencies: {
        triggerFields: ['config'],
        resolve({ values }) {
          return {
            show: values?.config?.feeBearerMode === 'FULL_SUBSIDY_PROMOTION',
          };
        },
      },
    },
    {
      label: '最大分账接收方数',
      fieldName: 'config.maxDivideRecipients',
      component: 'InputNumber',
      rules: 'required',
      componentProps: { class: '!w-full', min: 1, max: 5 },
    },
    {
      label: '请求超时（秒）',
      fieldName: 'config.timeoutSeconds',
      component: 'InputNumber',
      rules: 'required',
      componentProps: { class: '!w-full', min: 1, max: 60 },
    },
    {
      label: '连接超时（秒）',
      fieldName: 'config.connectTimeoutSeconds',
      component: 'InputNumber',
      rules: 'required',
      componentProps: { class: '!w-full', min: 1, max: 60 },
    },
    {
      label: '自动重试次数',
      fieldName: 'config.maxRetries',
      component: 'InputNumber',
      rules: 'required',
      componentProps: { class: '!w-full', min: 0, max: 10 },
    },
    {
      label: '重试退避（秒）',
      fieldName: 'config.retryBackoffSeconds',
      component: 'InputNumber',
      rules: 'required',
      componentProps: { class: '!w-full', min: 1, max: 300 },
    },
    {
      label: '每秒限流请求数',
      fieldName: 'config.rateLimitPerSecond',
      component: 'InputNumber',
      rules: 'required',
      help: '按易宝配额设置，避免回调查询和重试任务触发接口限流。',
      componentProps: { class: '!w-full', min: 1, max: 1000 },
    },
    ...createYeepayCallbackSchemas(),
  ];
}

export function createYeepayChannelDefaults(): Record<string, unknown> {
  return {
    appKeyRef: undefined,
    privateKeyRef: undefined,
    publicKeyRef: undefined,
    publicCertificateRef: undefined,
    serverUrl: 'https://openapi.yeepay.com/yop-center',
    yosServerUrl: 'https://yos.yeepay.com/yop-center',
    sdkProvider: 'yeepay',
    sdkEnv: 'prod',
    signingCertType: 'RSA2048',
    platformCertSerialNo: undefined,
    parentMerchantNo: undefined,
    collectionMerchantNo: undefined,
    appId: undefined,
    orderShippingManaged: false,
    wechatTransactionIdField: undefined,
    fundProcessType: 'DELAY_SETTLE',
    platformDivideProportion: 1,
    businessRole: 'SETTLED_MERCHANT',
    sharePermission: 'SHARE',
    divideBackPermission: 'EASYSHARE_BACK_MERCHANT',
    fullAmountDivideConfirmed: false,
    feeBearerMode: 'PLATFORM_FEE_ACCOUNT',
    feeSubsidyPromotionNo: undefined,
    maxDivideRecipients: 5,
    timeoutSeconds: 10,
    connectTimeoutSeconds: 5,
    maxRetries: 3,
    retryBackoffSeconds: 3,
    rateLimitPerSecond: 20,
  };
}

function createYeepayCallbackSchemas(): VbenFormSchema[] {
  return [
    ['paymentNotifyUrl', '支付回调地址'],
    ['clearingNotifyUrl', '清算回调地址'],
    ['divideNotifyUrl', '分账回调地址'],
    ['refundNotifyUrl', '退款回调地址'],
    ['divideBackNotifyUrl', '资金归还回调地址'],
    ['merchantNotifyUrl', '商家入网回调地址'],
  ].map(([field, label]) => ({
    label,
    fieldName: `config.${field}`,
    component: 'Input',
    rules: 'required',
    componentProps: {
      placeholder: `https://example.com/admin-api/pay/notify/yeepay/${field}`,
    },
  }));
}
