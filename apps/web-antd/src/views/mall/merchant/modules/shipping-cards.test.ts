import { createApp } from 'vue';

import { afterEach, expect, it, vi } from 'vitest';

import {
  getMerchantPrintDevices,
  getMerchantShippingCards,
  updateMerchantShippingCard,
  updateShippingCardDefaults,
  updateShippingCardReturns,
} from '#/api/mall/trade/logistics/shipping-card';

import ShippingCards from './shipping-cards.vue';

vi.mock('#/api/mall/trade/logistics/shipping-card', () => ({
  createMerchantShippingCard: vi.fn(),
  updateMerchantShippingCard: vi.fn(),
  getMerchantPrintDevices: vi.fn(),
  getMerchantShippingCards: vi.fn(),
  updateShippingCardDefaults: vi.fn(),
  updateShippingCardReturns: vi.fn(),
}));

const card = {
  id: 2,
  merchantId: 7,
  name: '杭州仓',
  maskedMonthlyCard: '******1234',
  senderName: '陈',
  senderPhone: '123',
  senderProvince: '浙江',
  senderCity: '杭州市',
  senderDistrict: '余杭区',
  senderAddress: '文一路',
  shippingDetailsComplete: true,
};

let app: ReturnType<typeof createApp>;
function mount() {
  const host = document.createElement('div');
  document.body.append(host);
  app = createApp(ShippingCards);
  app.mount(host);
  return host;
}
afterEach(() => {
  app.unmount();
  document.body.replaceChildren();
  vi.resetAllMocks();
});
it('shows masked card, origin and device without authorization controls', async () => {
  vi.mocked(getMerchantPrintDevices).mockResolvedValue([
    {
      id: 5,
      deviceCode: 'ZJ',
      deviceName: '杭州打印机',
      status: 0,
      defaultFlag: true,
    },
  ]);
  vi.mocked(getMerchantShippingCards).mockResolvedValue([card]);
  const host = mount();
  await vi.waitFor(() => expect(host.textContent).toContain('******1234'));
  for (const text of ['文一路', '杭州市', '寄件资料完整'])
    expect(host.textContent).toContain(text);
  expect(host.textContent).not.toContain('默认打印工作站');
  expect(host.textContent).not.toContain('手动核验授权');
  expect(host.textContent).not.toContain('已授权');
  expect(host.textContent).not.toContain('待确认');
});

it('can reload after a failed list request', async () => {
  vi.mocked(getMerchantPrintDevices).mockResolvedValue([]);
  vi.mocked(getMerchantShippingCards)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue([card]);
  const host = mount();
  await vi.waitFor(() => expect(host.textContent).toContain('加载失败'));
  [...host.querySelectorAll('button')]
    .find((button) =>
      button.textContent?.replaceAll(/\s/g, '').includes('重试'),
    )!
    .click();
  await vi.waitFor(() => expect(host.textContent).toContain('******1234'));
});

it('edits migrated sender settings without resubmitting the secret or the merchant id', async () => {
  vi.mocked(getMerchantPrintDevices).mockResolvedValue([
    {
      id: 5,
      deviceCode: 'ZJ',
      deviceName: '杭州打印机',
      status: 0,
      defaultFlag: true,
    },
  ]);
  vi.mocked(getMerchantShippingCards).mockResolvedValue([card]);
  vi.mocked(updateMerchantShippingCard).mockResolvedValue(card);
  const host = mount();
  const byText = (root: ParentNode, label: string) =>
    [...root.querySelectorAll('button')].find(
      (button) => button.textContent?.replaceAll(/\s/g, '') === label,
    );
  await vi.waitFor(() => expect(byText(host, '编辑寄件资料')).toBeTruthy());
  byText(host, '编辑寄件资料')!.click();
  await vi.waitFor(() =>
    expect(document.querySelector('[role=dialog]')).toBeTruthy(),
  );
  const dialog = document.querySelector('[role=dialog]')!;
  expect(dialog.textContent).toContain(card.maskedMonthlyCard);
  expect(dialog.querySelector('input[type=password]')).toBeNull();
  const address = dialog.querySelector<HTMLInputElement>(
    '#form_item_senderAddress',
  )!;
  address.value = '文二路';
  address.dispatchEvent(new Event('input', { bubbles: true }));
  byText(dialog, '保存')!.click();
  await vi.waitFor(() =>
    expect(updateMerchantShippingCard).toHaveBeenCalledWith(card.id, {
      name: card.name,
      senderName: card.senderName,
      senderPhone: card.senderPhone,
      senderProvince: card.senderProvince,
      senderDistrict: card.senderDistrict,
      senderCity: card.senderCity,
      senderAddress: '文二路',
    }),
  );
});

it('saves the expanded card only and keeps shipping independent from incomplete returns', async () => {
  vi.mocked(getMerchantShippingCards).mockResolvedValue([
    { ...card, defaultWeightKg: 1.25, returnSameAsSender: false },
    { ...card, id: 3, name: '峨眉山仓', defaultWeightKg: 0.5 },
  ]);
  vi.mocked(updateShippingCardDefaults).mockResolvedValue(true);
  vi.mocked(updateShippingCardReturns).mockResolvedValue(true);
  const host = mount();
  const first = await vi.waitFor(() => {
    const section = host.querySelector('[data-card-id="2"]');
    expect(section).not.toBeNull();
    return section!;
  });
  const second = host.querySelector('[data-card-id="3"]')!;
  expect(first.querySelector('h4')?.textContent).toBe('默认寄件设置');
  expect(first.textContent).toContain('电商标快');
  expect(first.textContent).toContain('顺丰标快');
  first
    .querySelector('form')!
    .dispatchEvent(new Event('submit', { cancelable: true }));
  await vi.waitFor(() =>
    expect(updateShippingCardDefaults).toHaveBeenCalledExactlyOnceWith(2, {
      defaultWeightKg: 1.25,
    }),
  );
  expect(updateShippingCardReturns).not.toHaveBeenCalled();

  second.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
  await vi.waitFor(() =>
    expect(
      second
        .querySelector('button[aria-expanded]')
        ?.getAttribute('aria-expanded'),
    ).toBe('true'),
  );
  expect(
    first.querySelector('button[aria-expanded]')?.getAttribute('aria-expanded'),
  ).toBe('false');
  second
    .querySelectorAll('form')[0]!
    .dispatchEvent(new Event('submit', { cancelable: true }));
  second
    .querySelectorAll('form')[1]!
    .dispatchEvent(new Event('submit', { cancelable: true }));
  await vi.waitFor(() => {
    expect(updateShippingCardDefaults).toHaveBeenLastCalledWith(3, {
      defaultWeightKg: 0.5,
    });
    expect(updateShippingCardReturns).toHaveBeenCalledExactlyOnceWith(3, {
      returnSameAsSender: true,
    });
  });
});
