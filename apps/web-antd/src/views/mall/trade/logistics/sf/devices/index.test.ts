import { createApp } from 'vue';

import { formatDateTime } from '@vben/utils';

import { expect, it, vi } from 'vitest';

import Devices from './index.vue';

vi.mock('@vben/common-ui', () => ({
  Page: { template: '<div><slot /></div>' },
}));
vi.mock('#/api/mall/trade/logistics/sf', () => ({
  enrollPrintDevice: vi.fn(),
  getMerchantSfSupportedPaperSpecs: async () => ['SF_100_150'],
  getPrintDevices: async () => [
    {
      id: 1,
      deviceCode: 'ws-1',
      deviceName: 'Rick',
      lastPollTime: 1_796_117_692_000,
      status: 0,
    },
    { id: 2, deviceCode: 'ws-2', deviceName: 'Rick', status: 0 },
  ],
}));
vi.mock('#/api/mall/product/merchant', () => ({
  getSimpleMerchantList: async () => [{ id: 41, name: '商家甲' }],
}));

it('distinguishes same-name workstations and formats each last connection', async () => {
  const host = document.createElement('div');
  const app = createApp(Devices);
  app.mount(host);
  try {
    await vi.waitFor(() => expect(host.textContent).toContain('Rick'));
    expect(host.textContent).toContain('PrintBridge 当前配置的默认打印机');
    expect(host.textContent).toContain('下载并注册工作站');
    expect(host.textContent).toContain('工作站由平台统一注册');
    const rows = [...host.querySelectorAll('tbody tr')].map(
      (row) => row.textContent,
    );
    expect(rows.find((row) => row?.includes('ws-1'))).toContain(
      formatDateTime(1_796_117_692_000),
    );
    expect(rows.find((row) => row?.includes('ws-2'))).toContain('暂无连接记录');
  } finally {
    app.unmount();
  }
});
