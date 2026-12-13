import { createApp } from 'vue';

import { afterEach, expect, it, vi } from 'vitest';

import {
  confirmMerchantShippingCard,
  getMerchantPrintDevices,
  getMerchantShippingCards,
  updateMerchantShippingCard,
} from '#/api/mall/trade/logistics/shipping-card';

import ShippingCards from './shipping-cards.vue';

vi.mock('#/api/mall/trade/logistics/shipping-card', () => ({
  confirmMerchantShippingCard: vi.fn(),
  createMerchantShippingCard: vi.fn(),
  updateMerchantShippingCard: vi.fn(),
  getMerchantPrintDevices: vi.fn(),
  getMerchantShippingCards: vi.fn(),
}));

const card = {
  id: 2,
  merchantId: 7,
  defaultDeviceId: 5,
  name: '杭州仓',
  maskedMonthlyCard: '******1234',
  senderName: '陈',
  senderPhone: '123',
  senderProvince: '浙江',
  senderCity: '杭州市',
  senderDistrict: '余杭区',
  senderAddress: '文一路',
  status: 'PENDING' as const,
  verificationMessage: '请先授权',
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
it('shows masked card, origin and device then updates authorization after retry', async () => {
  vi.mocked(getMerchantPrintDevices).mockResolvedValue([
    {
      id: 5,
      deviceCode: 'ZJ',
      deviceName: '杭州打印机',
      status: 0,
      defaultFlag: true,
    },
  ]);
  vi.mocked(getMerchantShippingCards)
    .mockResolvedValueOnce([card])
    .mockResolvedValue([
      { ...card, status: 'VERIFIED', verificationMessage: '' },
    ]);
  vi.mocked(confirmMerchantShippingCard).mockResolvedValue({
    ...card,
    status: 'VERIFIED',
  });
  const host = mount();
  await vi.waitFor(() => expect(host.textContent).toContain('******1234'));
  for (const text of [
    '文一路',
    '杭州市',
    '杭州打印机',
    '请先授权',
    '授权核验为可选操作',
  ])
    expect(host.textContent).toContain(text);
  const button = [...host.querySelectorAll('button')].find((item) =>
    item.textContent?.includes('手动核验授权'),
  );
  button!.click();
  await vi.waitFor(() => expect(host.textContent).toContain('已授权'));
  expect(confirmMerchantShippingCard).toHaveBeenCalledWith(2);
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
      defaultDeviceId: 5,
    }),
  );
});
