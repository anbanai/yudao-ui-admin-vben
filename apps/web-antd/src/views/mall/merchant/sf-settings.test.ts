import { createApp } from 'vue';

import { afterEach, expect, it, vi } from 'vitest';

import SfSettings from './sf-settings.vue';

const mocks = vi.hoisted(() => ({
  getCards: vi.fn().mockResolvedValue([]),
  getConfig: vi.fn(),
  saveConfig: vi.fn(),
}));
vi.mock('@vben/common-ui', () => ({
  Page: { template: '<div><slot /></div>' },
}));
vi.mock('#/api/mall/trade/logistics/shipping-card', () => ({
  createMerchantShippingCard: vi.fn(),
  getMerchantShippingCards: mocks.getCards,
  updateMerchantShippingCard: vi.fn(),
  updateShippingCardDefaults: vi.fn(),
  updateShippingCardReturns: vi.fn(),
}));
vi.mock('#/api/merchant/workbench', () => ({
  getMerchantSfConfig: mocks.getConfig,
  updateMerchantSfConfig: mocks.saveConfig,
}));

let app: ReturnType<typeof createApp>;
let host: HTMLDivElement;

afterEach(() => {
  app.unmount();
  host.remove();
  vi.clearAllMocks();
});

const config = {
  configured: false,
  delegateEnabled: false,
  shippingSettingsConfigured: false,
  supportedPaperSpecs: [],
};

async function mountSettings(delegateEnabled: boolean) {
  mocks.getConfig.mockResolvedValue({ ...config, delegateEnabled });
  host = document.createElement('div');
  document.body.append(host);
  app = createApp(SfSettings);
  app.mount(host);
  await vi.waitFor(() =>
    expect(host.textContent).toContain('请先新增顺丰月结卡'),
  );
}

it('hides legacy delegation for ordinary shops', async () => {
  await mountSettings(false);
  expect(host.textContent).not.toContain('平台代发');
  expect(host.querySelector('form')).toBeNull();
});

it('revokes legacy delegation without requiring empty legacy sender or card fields', async () => {
  await mountSettings(true);
  await vi.waitFor(() =>
    expect(host.textContent).toContain('平台代发（已启用）'),
  );
  mocks.saveConfig.mockResolvedValue(true);
  mocks.getConfig.mockResolvedValue(config);
  const form = host.querySelector('form')!;
  form.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click();
  await vi.waitFor(() =>
    expect(form.querySelector('input[type="password"]')).toBeNull(),
  );
  form.dispatchEvent(new Event('submit', { cancelable: true }));
  await vi.waitFor(() => {
    expect(mocks.saveConfig).toHaveBeenCalledExactlyOnceWith({
      delegateEnabled: false,
    });
    expect(host.textContent).not.toContain('平台代发（已启用）');
  });
});
