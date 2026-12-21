import { createApp } from 'vue';

import { getCurrentTimezone, setCurrentTimezone } from '@vben/utils';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import PrintTasks from './sf/tasks/index.vue';
import SfWaybills from './sf/waybills/index.vue';
import WechatWaybills from './wechat/index.vue';

const timestamp = 1_796_116_092_000;
const formattedTime = '2026-12-01 17:08:12';
const originalTimezone = getCurrentTimezone();

vi.mock('@vben/common-ui', () => ({
  Page: { template: '<div><slot /></div>' },
}));
const { listWaybills, route } = vi.hoisted(() => ({
  listWaybills: vi.fn(),
  route: {
    name: 'TradeSfLogisticsWaybills',
    query: {} as { orderId?: string },
  },
}));
vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useRoute: () => route,
}));
vi.mock('#/api/mall/trade/logistics/sf', () => ({
  cancelSfWaybill: vi.fn(),
  getPrintTasks: async () => [
    {
      id: 1,
      jobId: 'first-job',
      deviceId: 7,
      deviceName: '仓库打单台',
      status: 'DISPATCHED',
      createTime: timestamp,
      leaseExpireTime: '2026-12-01T09:09:12Z',
    },
    { id: 2, jobId: 'completed-job', status: 'SUCCESS' },
  ],
  getSfWaybills: listWaybills,
  getSfWaybillTrace: async () => [
    { id: 1, operateTime: timestamp, content: '顺丰已揽收' },
  ],
  reprintSfWaybill: vi.fn(),
  syncSfWaybillTrace: vi.fn(),
}));
vi.mock('#/api/mall/trade/logistics/wechat', () => ({
  cancelWechatWaybill: vi.fn(),
  confirmWechatWaybillPrint: vi.fn(),
  getWechatLogisticsHistory: async () => [
    { id: 1, orderNo: 'WeChat order', createTime: timestamp },
  ],
  getWechatWaybillTrace: async () => [
    { id: 1, actionTime: timestamp, actionMsg: '包裹已签收' },
  ],
  syncWechatWaybillTrace: vi.fn(),
}));

beforeEach(() => {
  setCurrentTimezone('Asia/Shanghai');
  route.query = {};
  listWaybills.mockReset().mockResolvedValue([{ id: 1, orderNo: 'SF order' }]);
});
afterEach(() => setCurrentTimezone(originalTimezone));

it('shows readable creation and lease expiration times in the print queue', async () => {
  const host = document.createElement('div');
  const app = createApp(PrintTasks);
  app.mount(host);
  try {
    await vi.waitFor(() => expect(host.textContent).toContain('completed-job'));
    const firstRow = host.querySelector('[data-row-key="1"]');
    const completedRow = host.querySelector('[data-row-key="2"]');
    expect(firstRow?.textContent).toContain('仓库打单台');
    expect(firstRow?.textContent).toContain(formattedTime);
    expect(firstRow?.textContent).toContain('2026-12-01 17:09:12');
    const completedCells = completedRow?.querySelectorAll('td');
    expect(completedCells?.item(6).textContent).toBe('-');
    expect(completedCells?.item(8).textContent).toBe('-');
  } finally {
    app.unmount();
  }
});

it('shows a readable creation time in WeChat waybill history', async () => {
  const host = document.createElement('div');
  const app = createApp(WechatWaybills);
  app.mount(host);
  try {
    await vi.waitFor(() => expect(host.textContent).toContain('WeChat order'));
    expect(host.textContent).toContain(formattedTime);
  } finally {
    app.unmount();
  }
});

it.each([
  ['SF', SfWaybills, '顺丰已揽收'],
  ['WeChat', WechatWaybills, '包裹已签收'],
] as const)(
  'shows a readable time in each %s tracking entry',
  async (_, page, event) => {
    const host = document.createElement('div');
    document.body.append(host);
    const app = createApp(page);
    app.mount(host);
    try {
      const traceButton = await vi.waitFor(() => {
        const button = [...host.querySelectorAll('button')].find(
          (candidate) => candidate.textContent?.trim() === '轨迹',
        );
        expect(button).toBeDefined();
        return button!;
      });
      traceButton.click();
      await vi.waitFor(() => {
        const entry = [...document.querySelectorAll('.ant-timeline-item')].find(
          (item) => item.textContent?.includes(event),
        );
        expect(entry?.textContent ?? '').toContain(formattedTime);
      });
    } finally {
      app.unmount();
      host.remove();
    }
  },
);

it('loads only the opened order and offers reprint for its eligible parcel', async () => {
  route.query = { orderId: '42' };
  const parcel = {
    orderId: 42,
    orderNo: 'E42',
    deviceId: 7,
    deviceName: '仓库打单台',
    status: 'CREATED',
    printStatus: 'SUCCESS',
  };
  listWaybills.mockResolvedValue([
    { ...parcel, id: 11, waybillNo: 'SF11', reprintable: true },
    { ...parcel, id: 12, waybillNo: 'SF12', reprintable: false },
  ]);
  const host = document.createElement('div');
  const app = createApp(SfWaybills);
  app.directive('access', {});
  app.mount(host);
  try {
    await vi.waitFor(() => expect(host.textContent).toContain('SF12'));
    expect(listWaybills).toHaveBeenCalledWith(42);
    expect(host.textContent).toContain('仓库打单台');
    expect(host.querySelector('[data-row-key="11"]')?.textContent).toContain(
      '补打面单',
    );
    expect(
      host.querySelector('[data-row-key="12"]')?.textContent,
    ).not.toContain('补打面单');
  } finally {
    app.unmount();
  }
});
