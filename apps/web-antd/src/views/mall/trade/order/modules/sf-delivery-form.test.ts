import { createApp, defineComponent, h, nextTick } from 'vue';

import { beforeEach, expect, it, vi } from 'vitest';

import SfDeliveryForm from './sf-delivery-form.vue';

const api = vi.hoisted(() => ({
  close: vi.fn(),
  getData: vi.fn(),
  createSfWaybill: vi.fn(),
  getMerchantSfConfig: vi.fn(),
  getSfDelegateMerchants: vi.fn(),
}));
let modal: {
  onConfirm: () => Promise<void>;
  onOpenChange: (open: boolean) => Promise<void>;
};
vi.mock('#/api/mall/trade/logistics/sf', () => api);
vi.mock('@vben/common-ui', () => ({
  useVbenModal: (options: typeof modal) => {
    modal = options;
    return [
      defineComponent({
        props: { confirmDisabled: Boolean },
        setup:
          (props, { slots }) =>
          () =>
            h('div', [
              slots.default?.(),
              h('button', {
                disabled: props.confirmDisabled,
                onClick: options.onConfirm,
              }),
            ]),
      }),
      {
        close: api.close,
        lock: vi.fn(),
        unlock: vi.fn(),
        getData: api.getData,
      },
    ];
  },
}));

beforeEach(() => {
  vi.resetAllMocks();
  api.getData.mockReturnValue({
    id: 10,
    subOrders: [
      {
        id: 12,
        merchantId: 20,
        refundStatus: 0,
        status: 10,
      },
      { id: 13, merchantId: 21, refundStatus: 0, status: 10 },
    ],
  });
  api.getSfDelegateMerchants.mockResolvedValue({});
});

it('shows setup instructions only after confirming the merchant has no card', async () => {
  const host = document.createElement('div');
  const app = createApp(SfDeliveryForm);
  document.body.append(host);
  app.mount(host);
  try {
    let resolveConfig!: (config: object) => void;
    api.getMerchantSfConfig.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveConfig = resolve;
      }),
    );
    const opening = modal.onOpenChange(true);
    await nextTick();
    expect(host.textContent).not.toContain('未配置');
    resolveConfig({});
    await opening;
    await nextTick();
    expect(host.textContent).toContain('商家工作台');
    expect(host.textContent).toContain('顺丰月结卡号');

    await modal.onOpenChange(false);
    api.getMerchantSfConfig.mockResolvedValueOnce({
      monthlyCardMasked: '****1234',
    });
    await modal.onOpenChange(true);
    await nextTick();
    expect(host.textContent).toContain('****1234');
    expect(host.textContent).not.toContain('未配置');

    await modal.onOpenChange(false);
    api.getMerchantSfConfig.mockRejectedValueOnce(new Error('读取失败'));
    await modal.onOpenChange(true);
    await nextTick();
    expect(host.textContent).toContain('查询失败');
    expect(host.textContent).not.toContain('未配置');
  } finally {
    app.unmount();
    host.remove();
  }
});

it('bills the selected delegate while keeping the original sub-order', async () => {
  api.getSfDelegateMerchants.mockResolvedValueOnce({
    2: '新开门店',
    3: '另一门店',
    20: '履约店',
  });
  api.getMerchantSfConfig.mockImplementation(async (id: number) =>
    id === 2 ? { monthlyCardMasked: '****2887' } : {},
  );
  api.createSfWaybill.mockResolvedValue({ printStatus: 'FAILED' });
  const host = document.createElement('div');
  const app = createApp(SfDeliveryForm);
  document.body.append(host);
  app.mount(host);
  try {
    await modal.onOpenChange(true);
    await nextTick();
    await selectOption(host, 1, '新开门店');
    await vi.waitFor(() => expect(host.textContent).toContain('****2887'));
    await modal.onConfirm();
    expect(api.createSfWaybill).toHaveBeenCalledWith({
      orderId: 10,
      subOrderId: 12,
      sfDelegateMerchantId: 2,
    });
    await selectOption(host, 0, '商家 #21 · 13');
    await vi.waitFor(() => expect(host.textContent).toContain('未配置'));
    await modal.onConfirm();
    expect(api.createSfWaybill).toHaveBeenLastCalledWith({
      orderId: 10,
      subOrderId: 13,
      sfDelegateMerchantId: undefined,
    });
    await modal.onOpenChange(false);
    api.getSfDelegateMerchants.mockRejectedValueOnce(new Error('offline'));
    await modal.onOpenChange(true);
    await nextTick();
    expect(host.textContent).toContain('代发商家列表加载失败');
    await modal.onConfirm();
    expect(api.createSfWaybill).toHaveBeenLastCalledWith({
      orderId: 10,
      subOrderId: 12,
      sfDelegateMerchantId: undefined,
    });
  } finally {
    app.unmount();
    host.remove();
  }
});

it.each([
  [[], '此订单没有商家履约单'],
  [
    [{ id: 12, merchantId: 20, status: 20, refundStatus: 0 }],
    '没有可发货的履约单',
  ],
  [[{ id: 12, status: 10, refundStatus: 0 }], '所选履约单缺少商家信息'],
] as const)(
  'explains why shipping is unavailable for %j',
  async (subOrders, reason) => {
    api.getData.mockReturnValueOnce({ id: 10, subOrders });
    const host = document.createElement('div');
    const app = createApp(SfDeliveryForm);
    app.mount(host);
    try {
      await modal.onOpenChange(true);
      await nextTick();
      expect(host.textContent).toContain(reason);
      expect(host.querySelector('button')?.disabled).toBe(true);
      await modal.onConfirm();
      expect(api.createSfWaybill).not.toHaveBeenCalled();
      await modal.onOpenChange(false);
      await modal.onOpenChange(true);
      await nextTick();
      expect(host.querySelector('button')?.disabled).toBe(false);
      expect(host.textContent).not.toContain(reason);
      api.createSfWaybill.mockResolvedValueOnce({ printStatus: 'PENDING' });
      host.querySelector('button')!.click();
      await vi.waitFor(() => expect(api.close).toHaveBeenCalledOnce());
      expect(api.createSfWaybill).toHaveBeenCalledExactlyOnceWith({
        orderId: 10,
        subOrderId: 12,
        sfDelegateMerchantId: undefined,
      });
    } finally {
      app.unmount();
    }
  },
);

async function selectOption(host: HTMLElement, index: number, label: string) {
  const selector = host.querySelectorAll('.ant-select-selector').item(index);
  selector.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  await vi.waitFor(() => {
    const option = [
      ...document.querySelectorAll<HTMLElement>('.ant-select-item-option'),
    ].find((el) => el.textContent?.trim() === label);
    expect(option).toBeDefined();
    option!.click();
  });
  await nextTick();
}
