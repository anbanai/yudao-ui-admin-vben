import { createApp, nextTick } from 'vue';

import { formatDateTime } from '@vben/utils';

import { expect, it, vi } from 'vitest';

import { getPrintDevices } from '#/api/mall/trade/logistics/sf';

import Devices from './index.vue';

const mocks = vi.hoisted(() => ({
  clockRefs: [] as Array<{ value: Date }>,
}));

vi.mock('@vueuse/core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@vueuse/core')>();
  const { ref } = await import('vue');

  return {
    ...actual,
    useNow: () => {
      const now = ref(new Date());
      mocks.clockRefs.push(now);
      return now;
    },
  };
});

async function flushPromises() {
  await Promise.resolve();
  await nextTick();
  await Promise.resolve();
  await nextTick();
}

vi.mock('@vben/common-ui', () => ({
  Page: { template: '<div><slot /></div>' },
}));
vi.mock('#/api/mall/trade/logistics/sf', () => ({
  enrollPrintDevice: vi.fn(),
  getMerchantSfSupportedPaperSpecs: async () => ['SF_100_150'],
  getPrintDevices: vi.fn(async () => [
    {
      id: 1,
      merchantId: 41,
      deviceCode: 'ws-1',
      deviceName: 'Rick',
      lastPollTime: 1_796_117_692_000,
      status: 0,
    },
    {
      id: 2,
      merchantId: 99,
      deviceCode: 'ws-2',
      deviceName: 'Rick',
      status: 0,
    },
  ]),
}));
vi.mock('#/api/mall/product/merchant', () => ({
  getSimpleMerchantList: async () => [
    { id: 41, name: '商家甲', storeName: '甲的店铺' },
  ],
}));

it('distinguishes same-name workstations and formats each last connection', async () => {
  mocks.clockRefs.length = 0;
  const host = document.createElement('div');
  const app = createApp(Devices);
  app.mount(host);
  mocks.clockRefs[0]!.value = new Date(1_796_117_693_000);
  try {
    await vi.waitFor(() => expect(host.textContent).toContain('Rick'));
    const rows = [...host.querySelectorAll('tbody tr')].map(
      (row) => row.textContent,
    );
    expect(rows.find((row) => row?.includes('ws-1'))).toContain('甲的店铺');
    expect(rows.find((row) => row?.includes('ws-1'))).not.toContain('41');
    expect(rows.find((row) => row?.includes('ws-2'))).toContain('商家 99');
    expect(host.textContent).toContain('PrintBridge 当前配置的默认打印机');
    expect(host.textContent).toContain('平台下载配置并注册工作站');
    expect(host.textContent).toContain('工作站由平台统一管理');
    expect(host.textContent).toContain('无需进入商家工作台操作');
    expect(rows.find((row) => row?.includes('ws-1'))).toContain(
      formatDateTime(1_796_117_692_000),
    );
    expect(rows.find((row) => row?.includes('ws-2'))).toContain('暂无连接记录');
    expect(rows.find((row) => row?.includes('ws-1'))).toContain('在线');
    expect(rows.find((row) => row?.includes('ws-2'))).toContain('离线');
  } finally {
    app.unmount();
    mocks.clockRefs.length = 0;
  }
});

it('updates connection status from heartbeat changes and the reactive clock', async () => {
  mocks.clockRefs.length = 0;
  const host = document.createElement('div');
  const app = createApp(Devices);
  const offline = {
    id: 3,
    deviceCode: 'ws-3',
    deviceName: '仓库',
    defaultFlag: true,
    status: 0,
    lastPollTime: 100_000,
  };
  const devicesApi = vi.mocked(getPrintDevices);
  const online = { ...offline, lastPollTime: 200_000 };
  const stopped = { ...online, status: 1 };
  devicesApi
    .mockReset()
    .mockResolvedValueOnce([offline])
    .mockResolvedValueOnce([online])
    .mockResolvedValueOnce([stopped])
    .mockResolvedValueOnce([online]);
  try {
    app.mount(host);
    const clock = mocks.clockRefs[0]!;
    clock.value = new Date(200_000);
    await flushPromises();
    expect(host.querySelector('tr[data-row-key="3"]')?.textContent).toContain(
      '离线',
    );

    const refreshButton = [...host.querySelectorAll('button')].find((button) =>
      button.textContent?.replaceAll(/\s/g, '').includes('刷新'),
    );
    expect(refreshButton).toBeDefined();
    refreshButton?.click();
    await flushPromises();
    expect(host.querySelector('tr[data-row-key="3"]')?.textContent).toContain(
      '在线',
    );

    refreshButton?.click();
    await flushPromises();
    expect(host.querySelector('tr[data-row-key="3"]')?.textContent).toContain(
      '停用',
    );

    refreshButton?.click();
    await flushPromises();
    expect(host.querySelector('tr[data-row-key="3"]')?.textContent).toContain(
      '在线',
    );

    clock.value = new Date(260_001);
    await nextTick();
    expect(host.querySelector('tr[data-row-key="3"]')?.textContent).toContain(
      '离线',
    );
  } finally {
    app.unmount();
    devicesApi.mockReset();
    mocks.clockRefs.length = 0;
  }
});
