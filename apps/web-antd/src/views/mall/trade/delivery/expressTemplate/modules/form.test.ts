import type { MallDeliveryExpressTemplateApi } from '#/api/mall/trade/delivery/expressTemplate';
import type { ShippingCard } from '#/api/mall/trade/logistics/shipping-card';

import { createApp, defineComponent, h, nextTick, ref } from 'vue';

import { afterEach, expect, it, vi } from 'vitest';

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

import TemplateForm from './form.vue';

let modal: {
  onConfirm: () => Promise<void>;
  onOpenChange: (open: boolean) => Promise<void>;
};
let modalData: undefined | { copy?: boolean; id: number };
const updateSchema = vi.fn();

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
        getData: () => modalData,
      },
    ];
  },
}));
vi.mock('@vben/utils', () => ({
  cloneDeep: (value: object) => JSON.parse(JSON.stringify(value)),
  fenToYuan: (value: number) => String(value / 100),
  yuanToFen: (value: number) => Math.round(value * 100),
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
    const values = ref<
      Partial<MallDeliveryExpressTemplateApi.DeliveryExpressTemplate>
    >({
      name: '同城',
      merchantId: 99,
    });
    return [
      defineComponent(
        (_, { slots }) =>
          () =>
            h('div', [
              h('button', {
                id: 'owner1',
                onClick: () => {
                  values.value.merchantId = 1;
                  config.handleValuesChange(values.value, ['merchantId']);
                },
              }),
              h('button', {
                id: 'owner2',
                onClick: () => {
                  values.value.merchantId = 2;
                  config.handleValuesChange(values.value, ['merchantId']);
                },
              }),
              slots.charges?.(),
              slots.frees?.(),
              slots.billingCardId?.({
                componentProps: { value: values.value.billingCardId },
              }),
            ]),
      ),
      {
        validate: async () => ({ valid: true }),
        getValues: async () => values.value,
        setValues: async (data: typeof values.value) => {
          Object.assign(values.value, data);
        },
        updateSchema,
        setFieldValue: (field: string, value?: number) => {
          Object.assign(values.value, { [field]: value });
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
  modalData = undefined;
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

it('copies shared template rules into a new merchant template with fresh identifiers and unchanged prices', async () => {
  const original = {
    id: 12,
    name: '全国配送',
    chargeMode: 1,
    sort: 0,
    charges: [
      {
        id: 101,
        areaIds: [110_000],
        startCount: 1,
        startPrice: 800,
        extraCount: 1,
        extraPrice: 200,
      },
    ],
    frees: [{ id: 102, areaIds: [110_000], freeCount: 2, freePrice: 10_000 }],
  };
  vi.mocked(getDeliveryExpressTemplate).mockResolvedValue(original);
  vi.mocked(getShippingCards).mockResolvedValue([
    {
      id: 4,
      merchantId: 1,
      name: '乐山卡',
      shippingDetailsComplete: true,
    } as ShippingCard,
  ]);
  modalData = { id: 12, copy: true };
  const root = document.createElement('div');
  app = createApp(TemplateForm);
  app.mount(root);
  await modal.onOpenChange(true);
  root.querySelector<HTMLButtonElement>('#owner1')!.click();
  await vi.waitFor(() =>
    expect(root.querySelector('#card')?.textContent).toContain('乐山卡'),
  );
  root.querySelector<HTMLButtonElement>('#card')!.click();
  await nextTick();
  await modal.onConfirm();

  expect(updateDeliveryExpressTemplate).not.toHaveBeenCalled();
  expect(createDeliveryExpressTemplate).toHaveBeenCalledOnce();
  const saved = vi.mocked(createDeliveryExpressTemplate).mock.calls[0]![0];
  expect(saved.id).toBeUndefined();
  expect(saved.charges[0]).toEqual({ ...original.charges[0], id: undefined });
  expect(saved.frees[0]).toEqual({ ...original.frees[0], id: undefined });
  expect(saved.billingCardId).toBe(4);
  expect(saved.merchantId).toBe(1);
  expect(original.charges[0]!.id).toBe(101);
  expect(original.charges[0]!.startPrice).toBe(800);
});

it('locks merchant ownership during editing and preserves rule identifiers and prices', async () => {
  const template = {
    id: 20,
    merchantId: 6,
    billingCardId: 4,
    name: '新增模板',
    chargeMode: 1,
    sort: 0,
    charges: [
      {
        id: 103,
        areaIds: [110_000],
        startCount: 1,
        startPrice: 800,
        extraCount: 1,
        extraPrice: 200,
      },
    ],
    frees: [],
  };
  vi.mocked(getDeliveryExpressTemplate).mockResolvedValue(template);
  vi.mocked(getShippingCards).mockResolvedValue([
    {
      id: 4,
      merchantId: 6,
      shippingDetailsComplete: true,
    } as ShippingCard,
  ]);
  modalData = { id: 20 };
  app = createApp(TemplateForm);
  app.mount(document.createElement('div'));
  await modal.onOpenChange(true);
  await nextTick();
  expect(updateSchema).toHaveBeenCalledWith([
    { fieldName: 'merchantId', componentProps: { disabled: true } },
  ]);
  await modal.onConfirm();
  expect(updateDeliveryExpressTemplate).toHaveBeenCalledWith(template);
  expect(createDeliveryExpressTemplate).not.toHaveBeenCalled();
});

it('copies a merchant template through the merchant console using its own card', async () => {
  vi.mocked(getMerchantTemplate).mockResolvedValue({
    id: 20,
    merchantId: 42,
    billingCardId: 77,
    name: '商家包邮',
    chargeMode: 1,
    sort: 0,
    charges: [],
    frees: [{ id: 103, areaIds: [110_000], freeCount: 0, freePrice: 0 }],
  });
  vi.mocked(getMerchantShippingCards).mockResolvedValue([
    { id: 77, merchantId: 42, shippingDetailsComplete: true } as ShippingCard,
  ]);
  vi.mocked(getMerchantTemplateAreas).mockResolvedValue([]);
  modalData = { id: 20, copy: true };
  app = createApp(TemplateForm, { merchantConsole: true });
  app.mount(document.createElement('div'));
  await modal.onOpenChange(true);
  await nextTick();
  await modal.onConfirm();

  expect(getMerchantTemplate).toHaveBeenCalledWith(20);
  expect(getDeliveryExpressTemplate).not.toHaveBeenCalled();
  expect(updateMerchantTemplate).not.toHaveBeenCalled();
  expect(createMerchantTemplate).toHaveBeenCalledWith({
    merchantId: 42,
    billingCardId: 77,
    name: '商家包邮（副本）',
    chargeMode: 1,
    sort: 0,
    charges: [],
    frees: [{ areaIds: [110_000], freeCount: 0, freePrice: 0 }],
  });
});
