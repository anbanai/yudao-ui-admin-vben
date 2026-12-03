import { createApp } from 'vue';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import SfDevices from './sf-devices.vue';

vi.mock('#/api/merchant/workbench', () => ({
  enrollMerchantPrintDevice: vi.fn(),
  getMerchantPrintDevices: async () =>
    [1, 2].map((id) => ({
      id,
      defaultFlag: id === 1,
      deviceName: `工作站 ${id}`,
      lastPollTime: Date.now(),
      status: 0,
    })),
  testMerchantPrintDevice: vi.fn(),
}));

describe('merchant SF printing workstations', () => {
  let app: ReturnType<typeof createApp>;
  let host: HTMLDivElement;

  beforeEach(async () => {
    host = document.createElement('div');
    document.body.append(host);
    app = createApp(SfDevices, { supportedPaperSpecs: [] });
    app.mount(host);
    await vi.waitFor(() => {
      if (!host.textContent?.includes('打印工作站')) {
        throw new Error('打印工作站尚未加载');
      }
    });
  });

  afterEach(() => {
    app.unmount();
    host.remove();
  });

  it('does not expose persistent printer binding controls', () => {
    expect(host.textContent).toContain('PrintBridge 当前配置的默认打印机');
    expect(host.textContent).not.toContain('绑定打印机');
    expect(host.textContent).not.toContain('设为默认');
  });
});
