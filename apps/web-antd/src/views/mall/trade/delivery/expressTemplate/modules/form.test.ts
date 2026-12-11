import type { ShippingCard } from '#/api/mall/trade/logistics/shipping-card';

import { createApp, defineComponent, h, nextTick, ref } from 'vue';

import { afterEach, expect, it, vi } from 'vitest';

import {
  confirmMerchantShippingCard,
  confirmShippingCard,
  getMerchantShippingCards,
  getShippingCards,
} from '#/api/mall/trade/logistics/shipping-card';
import {
  createMerchantTemplate,
  getMerchantTemplateAreas,
} from '#/api/merchant/express-template';

import TemplateForm from './form.vue';

let modal: {
  onConfirm: () => Promise<void>;
  onOpenChange: (open: boolean) => Promise<void>;
};

vi.mock('@vben/common-ui', () => ({
  useVbenModal: (config: typeof modal) => {
    modal = config;
    return [
      defineComponent(
        (_, { slots }) =>
          () =>
            h('main', slots.default?.()),
      ),
      {
        lock: vi.fn(),
        unlock: vi.fn(),
        close: vi.fn(),
        getData: () => undefined,
      },
    ];
  },
}));
vi.mock('@vben/utils', () => ({
  cloneDeep: (value: object) => structuredClone(value),
  fenToYuan: vi.fn(),
  yuanToFen: vi.fn(),
}));
vi.mock('#/api/mall/trade/delivery/expressTemplate', () => ({
  createDeliveryExpressTemplate: vi.fn(),
  getDeliveryExpressTemplate: vi.fn(),
  updateDeliveryExpressTemplate: vi.fn(),
}));
vi.mock('#/api/mall/trade/logistics/shipping-card', () => ({
  confirmShippingCard: vi.fn(),
  getShippingCards: vi.fn(),
  confirmMerchantShippingCard: vi.fn(),
  getMerchantShippingCards: vi.fn(),
}));
vi.mock('#/api/merchant/express-template', () => ({
  getMerchantTemplateAreas: vi.fn(),
  getMerchantTemplate: vi.fn(),
  createMerchantTemplate: vi.fn(),
  updateMerchantTemplate: vi.fn(),
}));
vi.mock('#/api/system/area', () => ({ getAreaTree: async () => [] }));
vi.mock('#/locales', () => ({ $t: () => '' }));
vi.mock('../data', () => ({ useFormSchema: () => [] }));
vi.mock('./charge-item-form.vue', () => ({
  default: defineComponent({
    methods: { validate() {} },
    render: () => h('div'),
  }),
}));
vi.mock('./free-item-form.vue', () => ({
  default: defineComponent({
    methods: { validate() {} },
    render: () => h('div'),
  }),
}));
vi.mock('#/adapter/form', () => ({
  useVbenForm: (config: {
    handleValuesChange: (values: object, fields: string[]) => void;
  }) => {
    const billingCardId = ref<number>();
    return [
      defineComponent(
        (_, { slots }) =>
          () =>
            h('div', [
              h('button', {
                id: 'owner1',
                onClick: () =>
                  config.handleValuesChange({ merchantId: 1 }, ['merchantId']),
              }),
              h('button', {
                id: 'owner2',
                onClick: () =>
                  config.handleValuesChange({ merchantId: 2 }, ['merchantId']),
              }),
              slots.charges?.(),
              slots.frees?.(),
              slots.billingCardId?.({
                componentProps: { value: billingCardId.value },
              }),
            ]),
      ),
      {
        validate: async () => ({ valid: true }),
        getValues: async () => ({
          name: '同城',
          merchantId: 99,
          billingCardId: billingCardId.value,
        }),
        setFieldValue: (_field: string, value?: number) => {
          billingCardId.value = value;
        },
      },
    ];
  },
}));
vi.mock('ant-design-vue', () => ({
  Alert: defineComponent({
    props: ['message'],
    setup: (props) => () => h('p', props.message),
  }),
  Button: 'button',
  message: { warning: vi.fn(), error: vi.fn(), success: vi.fn() },
  Select: defineComponent({
    props: ['options', 'value', 'disabled'],
    emits: ['update:value'],
    setup(props, { emit }) {
      return () =>
        h(
          'button',
          {
            id: 'card',
            disabled: props.disabled || props.options[0]?.disabled,
            onClick: () => emit('update:value', props.options[0]?.value),
          },
          props.value ?? props.options[0]?.label,
        );
    },
  }),
}));

let app: ReturnType<typeof createApp>;
afterEach(() => {
  app.unmount();
  vi.resetAllMocks();
});
it('allows selecting a pending card without calling optional authorization checks', async () => {
  const card: ShippingCard = {
    id: 12,
    merchantId: 1,
    name: '卡 A',
    maskedMonthlyCard: '******1234',
    senderCity: '杭州',
    senderProvince: '',
    senderName: '',
    senderPhone: '',
    senderAddress: '',
    status: 'PENDING',
  };
  const second = { ...card, id: 22, merchantId: 2, name: '卡 B' };
  vi.mocked(getShippingCards)
    .mockResolvedValueOnce([card])
    .mockResolvedValueOnce([second]);
  const root = document.createElement('div');
  app = createApp(TemplateForm);
  app.mount(root);
  const button = (id: string) => root.querySelector<HTMLButtonElement>(id)!;
  expect(button('#card').disabled).toBe(true);
  button('#owner1').click();
  await vi.waitFor(() => expect(button('#card').textContent).toContain('卡 A'));
  button('#card').click();
  await vi.waitFor(() => expect(button('#card').textContent).toBe('12'));
  expect(confirmShippingCard).not.toHaveBeenCalled();
  button('#owner2').click();
  await vi.waitFor(() => expect(button('#card').textContent).toContain('卡 B'));
  button('#card').click();
  await vi.waitFor(() => expect(button('#card').textContent).toBe('22'));
  expect(confirmShippingCard).not.toHaveBeenCalled();
});

it('explains why an incomplete registered card cannot be selected', async () => {
  vi.mocked(getMerchantShippingCards).mockResolvedValue([
    {
      id: 77,
      merchantId: 42,
      name: '旧卡',
      maskedMonthlyCard: '****1234',
      senderName: '',
      senderAddress: '',
      senderCity: '',
      senderPhone: '',
      senderProvince: '',
      status: 'VERIFIED',
      shippingDetailsComplete: false,
    },
  ]);
  const root = document.createElement('div');
  app = createApp(TemplateForm, { merchantConsole: true });
  app.mount(root);
  await modal.onOpenChange(true);
  await vi.waitFor(() =>
    expect(root.textContent).toContain('请补全寄件资料和默认工作站'),
  );
  expect(root.querySelector<HTMLButtonElement>('#card')?.disabled).toBe(true);
});

it('loads the current merchant’s areas and cards and saves the pending card owner', async () => {
  const card: Awaited<ReturnType<typeof confirmMerchantShippingCard>> = {
    id: 77,
    merchantId: 42,
    name: '广州卡',
    maskedMonthlyCard: '******1234',
    senderCity: '广州',
    senderProvince: '广东',
    senderName: '张三',
    senderPhone: '13800000000',
    senderAddress: '测试路',
    status: 'PENDING',
  };
  vi.mocked(getMerchantShippingCards).mockResolvedValue([card]);
  vi.mocked(getMerchantTemplateAreas).mockResolvedValue([]);
  const root = document.createElement('div');
  app = createApp(TemplateForm, { merchantConsole: true });
  app.mount(root);
  await modal.onOpenChange(true);
  await nextTick();
  expect(getMerchantTemplateAreas).toHaveBeenCalledOnce();
  expect(getMerchantShippingCards).toHaveBeenCalledOnce();
  expect(getShippingCards).not.toHaveBeenCalled();
  await modal.onConfirm();
  expect(createMerchantTemplate).not.toHaveBeenCalled();
  root.querySelector<HTMLButtonElement>('#card')!.click();
  await vi.waitFor(() =>
    expect(root.querySelector('#card')?.textContent).toBe('77'),
  );
  await modal.onConfirm();
  expect(confirmMerchantShippingCard).not.toHaveBeenCalled();
  expect(createMerchantTemplate).toHaveBeenCalledWith({
    name: '同城',
    merchantId: 42,
    billingCardId: 77,
  });
});
