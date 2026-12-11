import { createApp, defineComponent, h } from 'vue';

import { afterEach, expect, it, vi } from 'vitest';

import SfSettings from './sf-settings.vue';

const mocks = vi.hoisted(() => ({
  getConfig: vi.fn(),
}));

vi.mock('./modules/shipping-cards.vue', () => ({
  default: defineComponent(() => () => null),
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
  updateMerchantSfConfig: vi.fn(),
}));

let app: ReturnType<typeof createApp>;
let host: HTMLDivElement;

afterEach(() => {
  app.unmount();
  host.remove();
});

async function mountSettings(config: {
  configured: boolean;
  delegateEnabled?: boolean;
  dpi?: number;
  monthlyCardMasked?: string;
  paperHeightMm?: number;
  paperWidthMm?: number;
  shippingSettingsConfigured?: boolean;
  supportedPaperSpecs: string[];
}) {
  mocks.getConfig.mockResolvedValue(config);
  host = document.createElement('div');
  document.body.append(host);
  app = createApp(SfSettings);
  app.mount(host);
  await vi.waitFor(() => expect(host.querySelector('form')).not.toBeNull());
}

it('shows incomplete shipping alongside independent return settings', async () => {
  await mountSettings({
    configured: false,
    supportedPaperSpecs: ['76x130'],
  });

  expect(host.textContent).toContain('顺丰发货设置尚未完成');
  expect(host.textContent).toContain(
    '各仓月结卡、发件资料与工作站在上方统一管理',
  );
  expect(host.querySelector('button[type="submit"]')).not.toBeNull();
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
  expect(host.textContent).toContain('100×150 mm（已停用）');
});

it('keeps card numbers out of the default settings form', async () => {
  await mountSettings({
    configured: true,
    shippingSettingsConfigured: true,
    supportedPaperSpecs: ['76x130'],
  });

  expect(host.textContent).not.toContain('打印工作站');
  expect(host.textContent).not.toContain('顺丰月结卡号');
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
});
