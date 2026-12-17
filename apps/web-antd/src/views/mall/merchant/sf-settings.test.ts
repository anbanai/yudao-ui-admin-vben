import type { MerchantWorkbenchApi } from '#/api/merchant/workbench';

import { createApp, defineComponent, h } from 'vue';

import { afterEach, expect, it, vi } from 'vitest';

import SfSettings from './sf-settings.vue';

const mocks = vi.hoisted(() => ({
  getConfig: vi.fn(),
  getCards: vi.fn(),
  saveConfig: vi.fn(),
}));

vi.mock('#/api/mall/trade/logistics/shipping-card', () => ({
  createMerchantShippingCard: vi.fn(),
  getMerchantShippingCards: mocks.getCards,
  updateMerchantShippingCard: vi.fn(),
}));

vi.mock('@vben/common-ui', () => ({
  Page: defineComponent(
    (_, { slots }) =>
      () =>
        h('main', slots.default?.()),
  ),
}));

vi.mock('#/api/merchant/workbench', () => ({
  getMerchantSfConfig: mocks.getConfig,
  updateMerchantSfConfig: mocks.saveConfig,
}));

let app: ReturnType<typeof createApp>;
let host: HTMLDivElement;

afterEach(() => {
  vi.clearAllMocks();
  app.unmount();
  host.remove();
});

async function mountSettings(config: MerchantWorkbenchApi.SfConfig) {
  mocks.getConfig.mockResolvedValue(config);
  mocks.getCards.mockResolvedValue([]);
  host = document.createElement('div');
  document.body.append(host);
  app = createApp(SfSettings);
  app.mount(host);
  await vi.waitFor(() => expect(host.querySelector('form')).not.toBeNull());
}

it('shows incomplete shipping alongside independent return settings', async () => {
  await mountSettings({
    shippingSettingsConfigured: false,
    configured: false,
    supportedPaperSpecs: ['76x130'],
  });

  expect(host.textContent).toContain('顺丰发货设置尚未完成');
  const card = host.querySelector('form')?.closest('.ant-card');
  expect(card?.querySelector('.ant-card-head-title')?.textContent).toBe(
    '寄件月结卡',
  );
  expect(card?.querySelector('table')).not.toBeNull();
  expect(card?.querySelector('h3')?.textContent).toBe('默认寄件设置');
  expect(host.querySelector('button[type="submit"]')).not.toBeNull();
});

it('shows independent outbound and return products even when the addresses are shared', async () => {
  await mountSettings({
    configured: true,
    shippingSettingsConfigured: true,
    supportedPaperSpecs: ['76x130'],
  });

  expect(host.textContent).toContain('默认发货产品');
  expect(host.textContent).toContain('默认退货产品');
  expect(host.textContent).toContain('当场拒收时请顺丰按原单办理退回');
});

it('marks saved paper unavailable when the platform no longer supports it', async () => {
  await mountSettings({
    configured: true,
    shippingSettingsConfigured: true,
    dpi: 203,
    paperHeightMm: 150,
    paperWidthMm: 100,
    supportedPaperSpecs: ['76x130'],
  });

  expect(host.textContent).toContain('顺丰发货设置尚未完成');
  expect(host.textContent).toContain('已保存的纸张 100×150');
});

it('keeps card numbers out of the default settings form', async () => {
  await mountSettings({
    configured: true,
    shippingSettingsConfigured: true,
    supportedPaperSpecs: ['76x130'],
  });

  expect(host.textContent).not.toContain('打印工作站');
  expect(host.textContent).not.toContain('顺丰月结卡号');
  expect(host.textContent).not.toContain('平台代发');
  expect(host.querySelector('#senderName')).toBeNull();
});

it('shows the separate billing card field when platform delegation is enabled', async () => {
  await mountSettings({
    configured: true,
    shippingSettingsConfigured: true,
    delegateEnabled: true,
    monthlyCardMasked: '****1234',
    supportedPaperSpecs: ['76x130'],
  });

  expect(host.textContent).toContain('代发专用月结卡号');
  expect(host.querySelector('form')?.textContent).not.toContain('代发');
});

it.each([false, true])(
  'saves defaults with empty delegation details (delegation enabled: %s)',
  async (delegateEnabled) => {
    mocks.saveConfig.mockResolvedValue(true);
    await mountSettings({
      configured: false,
      delegateEnabled,
      returnSameAsSender: true,
      returnServiceCode: '2',
      serviceCode: '247',
      shippingSettingsConfigured: false,
      supportedPaperSpecs: ['76x130'],
    });

    host
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() =>
      expect(mocks.saveConfig).toHaveBeenCalledWith({
        defaultWeightKg: 1,
        dpi: 203,
        paperHeightMm: 130,
        paperWidthMm: 76,
        returnSameAsSender: true,
        returnServiceCode: '2',
        serviceCode: '247',
      }),
    );
  },
);

it('submits an independent return address even when the district is optional', async () => {
  mocks.saveConfig.mockResolvedValue(true);
  await mountSettings({
    configured: false,
    returnAddress: '仓库地址',
    returnCity: '乐山市',
    returnName: '售后仓',
    returnPhone: '13800138000',
    returnProvince: '四川省',
    returnSameAsSender: false,
    returnServiceCode: '2',
    serviceCode: '247',
    shippingSettingsConfigured: false,
    supportedPaperSpecs: ['76x130'],
  });

  host
    .querySelector('form')
    ?.dispatchEvent(new Event('submit', { cancelable: true }));
  await vi.waitFor(() =>
    expect(mocks.saveConfig).toHaveBeenCalledWith(
      expect.objectContaining({
        returnAddress: '仓库地址',
        returnDistrict: '',
        returnSameAsSender: false,
      }),
    ),
  );
});

it('can turn off delegation with empty sender, card and default settings', async () => {
  mocks.saveConfig.mockImplementation(async () => {
    mocks.getConfig.mockResolvedValue({
      configured: false,
      delegateEnabled: false,
      shippingSettingsConfigured: false,
      supportedPaperSpecs: [],
    });
    return true;
  });
  await mountSettings({
    configured: false,
    delegateEnabled: true,
    shippingSettingsConfigured: false,
    supportedPaperSpecs: [],
  });

  const delegation = host.querySelectorAll('form')[1]!;
  delegation.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click();
  await vi.waitFor(() =>
    expect(delegation.querySelector('input[type="password"]')).toBeNull(),
  );
  delegation.dispatchEvent(new Event('submit', { cancelable: true }));

  await vi.waitFor(() => {
    expect(mocks.saveConfig).toHaveBeenCalledExactlyOnceWith({
      delegateEnabled: false,
    });
    expect(host.textContent).not.toContain('平台代发（已启用）');
  });
});
