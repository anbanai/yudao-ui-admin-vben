import { createApp, defineComponent, h, nextTick } from 'vue';

import { afterEach, expect, it, vi } from 'vitest';

import {
  batchCreateSfWaybills,
  createOrderSfWaybills,
  createSfWaybill,
  getPrintDeviceOptions,
} from '#/api/mall/trade/logistics/sf';

import BatchForm from './sf-batch-delivery-form.vue';

const modal = vi.hoisted(() => ({
  open: undefined as ((open: boolean) => Promise<void>) | undefined,
  submit: undefined as (() => Promise<void>) | undefined,
  getData: vi.fn(),
}));
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@vben/common-ui', () => ({
  useVbenModal: (config: {
    onConfirm: typeof modal.submit;
    onOpenChange: typeof modal.open;
  }) => {
    modal.open = config.onOpenChange;
    modal.submit = config.onConfirm;
    return [
      defineComponent(
        (_, { slots }) =>
          () =>
            h('main', slots.default?.()),
      ),
      { getData: modal.getData, lock: vi.fn(), unlock: vi.fn() },
    ];
  },
}));
vi.mock('#/api/mall/trade/logistics/sf', () => ({
  getPrintDeviceOptions: vi.fn(),
  batchCreateSfWaybills: vi.fn(),
  createSfWaybill: vi.fn(),
  createOrderSfWaybills: vi.fn(),
}));
let app: ReturnType<typeof createApp>;
afterEach(() => {
  app.unmount();
  document.body.replaceChildren();
  vi.clearAllMocks();
});
it('requires a selected workstation for printing and retrying failed parcels', async () => {
  const west = {
    id: 11,
    merchantId: 5,
    merchantName: '茶商',
    shippingCardId: 7,
    shippingCardName: '西仓卡',
    senderCity: '成都',
    status: 10,
  };
  const east = {
    id: 12,
    merchantId: 5,
    merchantName: '茶商',
    shippingCardId: 8,
    shippingCardName: '东仓卡',
    senderCity: '宁波',
    status: 10,
  };
  modal.getData.mockReturnValue({
    orders: [
      { id: 1, subOrders: [west, east] },
      {
        id: 2,
        subOrders: [{ id: 13, merchantId: 5, shippingCardId: 7, status: 10 }],
      },
    ],
    fulfillmentFilter: { merchantId: 5, shippingCardId: 7 },
  });
  vi.mocked(getPrintDeviceOptions).mockResolvedValue([
    { id: 21, name: '西仓打印机' },
    { id: 22, name: '东仓打印机' },
  ]);
  const waybill = {
    id: 31,
    orderId: 1,
    subOrderId: 11,
    orderNo: '1001',
    providerOrderNo: 'SF31',
    serviceCode: '247',
    status: 'CREATED' as const,
    printStatus: 'PENDING' as const,
    deliveryStatus: 'PENDING' as const,
    reused: false,
    senderCity: '成都',
    shippingCardName: '西仓卡',
  };
  const failed = {
    ...waybill,
    id: 32,
    serviceCode: '1',
    subOrderId: 11,
    status: 'FAILED' as const,
    printStatus: 'FAILED' as const,
    senderCity: '成都',
    shippingCardName: '西仓卡',
  };
  vi.mocked(batchCreateSfWaybills).mockResolvedValue([waybill, failed]);
  vi.mocked(createSfWaybill).mockResolvedValue({
    ...failed,
    serviceCode: '2',
    status: 'CREATED',
    printStatus: 'PENDING',
  });
  const host = document.createElement('div');
  document.body.append(host);
  app = createApp(BatchForm);
  app.mount(host);
  await modal.open!(true);
  for (const label of ['请选择在线打印工作站', '成都', '西仓卡'])
    expect(host.textContent).toContain(label);
  expect(host.textContent).not.toContain('旧版履约单打印工作站');
  expect(batchCreateSfWaybills).not.toHaveBeenCalled();
  await modal.submit!();
  expect(batchCreateSfWaybills).not.toHaveBeenCalled();
  (
    [...host.querySelectorAll('.ant-select-selector')].at(-1) as HTMLElement
  ).dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('西仓打印机'),
  );
  const option = [...document.querySelectorAll('.ant-select-item-option')].find(
    (item) => item.textContent?.includes('西仓打印机'),
  ) as HTMLElement;
  option.click();
  await modal.submit!();
  expect(batchCreateSfWaybills).toHaveBeenCalledWith({
    orderIds: [1, 2],
    deviceId: 21,
    merchantId: 5,
    shippingCardId: 7,
  });
  expect(host.textContent).toContain('下单产品');
  expect(host.textContent).toContain('电商标快');
  expect(host.textContent).toContain('顺丰特快');
  const retry = [...host.querySelectorAll('button')].find((button) =>
    button.textContent?.includes('重试此履约单'),
  );
  const clear = [...host.querySelectorAll('.ant-select-clear')].at(
    -1,
  ) as HTMLElement;
  clear.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  await nextTick();
  retry!.click();
  expect(createSfWaybill).not.toHaveBeenCalled();
  (
    [...host.querySelectorAll('.ant-select-selector')].at(-1) as HTMLElement
  ).dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('西仓打印机'),
  );
  (
    [...document.querySelectorAll('.ant-select-item-option')].find((item) =>
      item.textContent?.includes('西仓打印机'),
    ) as HTMLElement
  ).click();
  await nextTick();
  retry!.click();
  await vi.waitFor(() =>
    expect(host.textContent).not.toContain('重试此履约单'),
  );
  expect(host.textContent).toContain('顺丰标快');
  expect(createSfWaybill).toHaveBeenCalledWith({
    orderId: 1,
    subOrderId: 11,
    deviceId: 21,
  });
  modal.getData.mockReturnValue({
    orders: [{ id: 2, subOrders: [{ id: 13, status: 10 }] }],
  });
  await modal.open!(true);
  expect(host.textContent).toContain('请选择在线打印工作站');
});

it.each([1, 2])(
  'keeps filtered preview and print requests aligned for %i orders',
  async (count) => {
    const orders = Array.from({ length: count }, (_, index) => ({
      id: index + 1,
      subOrders: [
        {
          id: 11 + index * 10,
          merchantId: 3,
          merchantName: '商家甲',
          shippingCardId: 7,
          shippingCardName: '西仓卡',
          status: 10,
        },
        {
          id: 12 + index * 10,
          merchantId: 4,
          merchantName: '商家乙',
          shippingCardId: 8,
          shippingCardName: '东仓卡',
          status: 10,
        },
      ],
    }));
    modal.getData.mockReturnValue({
      orders,
      fulfillmentFilter: { merchantId: 3, shippingCardId: 7 },
    });
    vi.mocked(getPrintDeviceOptions).mockResolvedValue([
      { id: 21, name: '西仓打印机' },
    ]);
    vi.mocked(batchCreateSfWaybills).mockResolvedValue([]);
    vi.mocked(createOrderSfWaybills).mockResolvedValue([]);
    const host = document.createElement('div');
    document.body.append(host);
    app = createApp(BatchForm);
    app.mount(host);
    await modal.open!(true);
    await nextTick();
    expect(host.textContent).toContain('西仓卡');
    expect(host.textContent).not.toContain('东仓卡');
    expect(host.textContent).not.toContain('商家乙');
    (
      [...host.querySelectorAll('.ant-select-selector')].at(-1) as HTMLElement
    ).dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain('西仓打印机'),
    );
    (
      [...document.querySelectorAll('.ant-select-item-option')].find((item) =>
        item.textContent?.includes('西仓打印机'),
      ) as HTMLElement
    ).click();
    await nextTick();
    await modal.submit!();
    const scope = { deviceId: 21, merchantId: 3, shippingCardId: 7 };
    const expectedApi =
      count === 1 ? createOrderSfWaybills : batchCreateSfWaybills;
    const unusedApi =
      count === 1 ? batchCreateSfWaybills : createOrderSfWaybills;
    const expectedPayload =
      count === 1 ? { orderId: 1, ...scope } : { orderIds: [1, 2], ...scope };
    expect(expectedApi).toHaveBeenCalledWith(expectedPayload);
    expect(unusedApi).not.toHaveBeenCalled();
  },
);
