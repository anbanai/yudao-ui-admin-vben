import { createApp } from 'vue';

import { afterEach, expect, it, vi } from 'vitest';

import {
  createMerchantShippingCard,
  getMerchantShippingCardOptions,
  getMerchantShippingCards,
  updateMerchantShippingCard,
} from '#/api/mall/trade/logistics/shipping-card';

import ShippingCards from './shipping-cards.vue';

vi.mock('#/api/mall/trade/logistics/shipping-card', () => ({
  createMerchantShippingCard: vi.fn(),
  updateMerchantShippingCard: vi.fn(),
  getMerchantShippingCardOptions: vi.fn(),
  getMerchantShippingCards: vi.fn(),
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
  serviceCode: '247',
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
it('shows a card summary with one edit entry and no inline form', async () => {
  vi.mocked(getMerchantShippingCards).mockResolvedValue([card]);
  const host = mount();
  await vi.waitFor(() => expect(host.textContent).toContain('******1234'));
  for (const text of ['文一路', '杭州市', '寄件资料完整'])
    expect(host.textContent).toContain(text);
  expect(host.textContent).toContain('电商标快');
  expect(host.textContent).not.toContain('默认打印工作站');
  expect(host.textContent).not.toContain('手动核验授权');
  expect(host.textContent).not.toContain('已授权');
  expect(host.textContent).not.toContain('待确认');
  expect(host.querySelector('form')).toBeNull();
  expect(host.querySelector('button[aria-expanded]')).toBeNull();
  expect(byText(host, '编辑月结卡')).toBeTruthy();
});

it('can reload after a failed list request', async () => {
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
  vi.mocked(getMerchantShippingCards).mockResolvedValue([card]);
  vi.mocked(updateMerchantShippingCard).mockResolvedValue({
    ...card,
    serviceCode: '2',
    returnServiceCode: '247',
  });
  const host = mount();
  await vi.waitFor(() => expect(byText(host, '编辑月结卡')).toBeTruthy());
  byText(host, '编辑月结卡')!.click();
  await vi.waitFor(() =>
    expect(document.querySelector('[role=dialog]')).toBeTruthy(),
  );
  const dialog = document.querySelector('[role=dialog]')!;
  expect(dialog.textContent).toContain(card.maskedMonthlyCard);
  expect(dialog.querySelectorAll('form')).toHaveLength(1);
  const details = dialog.querySelector(
    'section[aria-labelledby="shipping-card-details-title"]',
  )!;
  expect(details.textContent).toContain('月结卡与寄件资料');
  for (const section of ['默认寄件设置', '售后退货设置']) {
    expect(
      details.querySelector(`section[aria-label="${section}"]`),
    ).toBeTruthy();
  }
  expect(details.textContent).toContain('当场拒收按原运单退回');
  for (const product of ['电商标快', '顺丰标快', '顺丰特快']) {
    expect(
      details.querySelector('[aria-label="默认寄件设置"]')?.textContent,
    ).toContain(product);
  }
  expect(dialog.querySelector('input[type=password]')).toBeNull();
  const address = dialog.querySelector<HTMLInputElement>(
    '#form_item_senderAddress',
  )!;
  address.value = '文二路';
  address.dispatchEvent(new Event('input', { bubbles: true }));
  const returnSection = details.querySelector('[aria-label="售后退货设置"]')!;
  expect(returnSection.textContent).toContain('退货新单产品');
  const products = [
    ...returnSection.querySelectorAll<HTMLInputElement>(
      'input[name=return-product]',
    ),
  ];
  expect(products.map((input) => input.value)).toEqual(['2', '247']);
  expect(products[0]?.checked).toBe(true);
  products[1]!.click();
  chooseProduct(dialog, '2');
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
      serviceCode: '2',
      returns: { returnSameAsSender: true, returnServiceCode: '247' },
    }),
  );
  await vi.waitFor(() =>
    expect(host.querySelector('[data-card-id]')?.textContent).toContain(
      '顺丰标快',
    ),
  );
  byText(host, '编辑月结卡')!.click();
  await vi.waitFor(() =>
    expect(
      document.querySelector<HTMLInputElement>(
        'input[name=shipping-product][value="2"]',
      )?.checked,
    ).toBe(true),
  );
  expect(
    document.querySelector<HTMLInputElement>(
      'input[name=return-product][value="247"]',
    )?.checked,
  ).toBe(true);
});

it('creates the first card with platform options and keeps the form when saving fails', async () => {
  vi.mocked(getMerchantShippingCards).mockResolvedValue([]);
  vi.mocked(getMerchantShippingCardOptions).mockResolvedValue({
    defaultWeightKg: 1,
    paperWidthMm: 76,
    paperHeightMm: 130,
    dpi: 203,
    supportedPaperSpecs: ['76x130'],
  });
  vi.mocked(createMerchantShippingCard)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue(card);
  const host = mount();
  const addButton = await vi.waitFor(() => {
    expect(host.textContent).toContain('请先新增顺丰月结卡');
    const button = byText(host, '新增月结卡');
    expect(button?.hasAttribute('disabled')).toBe(false);
    return button!;
  });
  addButton.click();
  expect(getMerchantShippingCardOptions).toHaveBeenCalledOnce();
  const dialog = await vi.waitFor(() => {
    const element = document.querySelector('[role=dialog]');
    expect(element).toBeTruthy();
    expect(
      Number(
        element?.querySelector<HTMLInputElement>('.weight-input input')?.value,
      ),
    ).toBe(1);
    return element!;
  });
  for (const [field, value] of Object.entries({
    name: card.name,
    monthlyCard: '1234567890',
    senderName: card.senderName,
    senderPhone: card.senderPhone,
    senderProvince: card.senderProvince,
    senderCity: card.senderCity,
    senderDistrict: card.senderDistrict,
    senderAddress: card.senderAddress,
    defaultWeightKg: '1.25',
  })) {
    const input = dialog.querySelector<HTMLInputElement>(
      field === 'defaultWeightKg'
        ? '.weight-input input'
        : `#form_item_${field}`,
    )!;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  byText(dialog, '保存')!.click();
  await vi.waitFor(() =>
    expect(dialog.textContent).toContain('请选择发货产品'),
  );
  expect(createMerchantShippingCard).not.toHaveBeenCalled();
  chooseProduct(dialog, '2');
  byText(dialog, '保存')!.click();
  await vi.waitFor(() =>
    expect(createMerchantShippingCard).toHaveBeenCalledExactlyOnceWith({
      name: card.name,
      monthlyCard: '1234567890',
      senderName: card.senderName,
      senderPhone: card.senderPhone,
      senderProvince: card.senderProvince,
      senderCity: card.senderCity,
      senderDistrict: card.senderDistrict,
      senderAddress: card.senderAddress,
      serviceCode: '2',
      defaults: { defaultWeightKg: 1.25 },
      returns: { returnSameAsSender: true, returnServiceCode: '2' },
    }),
  );
  expect(
    dialog.querySelector<HTMLInputElement>('#form_item_senderAddress')?.value,
  ).toBe(card.senderAddress);
  byText(dialog, '保存')!.click();
  await vi.waitFor(() =>
    expect(host.textContent).toContain(card.maskedMonthlyCard),
  );
});

function chooseProduct(root: ParentNode, code: string) {
  root
    .querySelector<HTMLInputElement>(
      `input[name=shipping-product][value="${code}"]`,
    )!
    .click();
}

function byText(root: ParentNode, label: string) {
  return [...root.querySelectorAll('button')].find(
    (button) => button.textContent?.replaceAll(/\s/g, '') === label,
  );
}
