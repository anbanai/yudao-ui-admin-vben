import type { Slots } from 'vue';

import { createApp, h } from 'vue';

import { expect, it, vi } from 'vitest';

import Report from './index.vue';

const { get, route, filters } = vi.hoisted(() => ({
  get: vi.fn(),
  route: { name: '' },
  filters: { productName: '茶叶' },
}));
vi.mock('vue-router', () => ({ useRoute: () => route }));
vi.mock('#/api/request', () => ({ requestClient: { get } }));
vi.mock('#/utils', () => ({ getRangePickerDefaultProps: () => ({}) }));
vi.mock('@vben/hooks', () => ({ getDictOptions: () => [] }));
vi.mock('@vben/common-ui', () => ({
  Page: (_: unknown, { slots }: { slots: Slots }) =>
    h('main', slots.default?.()),
  SummaryCard: () => null,
}));
vi.mock('#/adapter/vxe-table', () => ({
  useVbenVxeGrid: () => [
    (_: unknown, { slots }: { slots: Slots }) =>
      h('div', slots['toolbar-tools']?.()),
    { formApi: { getValues: () => filters } },
  ],
}));

it.each([
  ['TradeReportPicking', 'picking'],
  ['TradeReportReconciliation', 'reconciliation'],
])('prints every filtered row from %s', async (name, type) => {
  route.name = name;
  const list = Array.from({ length: 201 }, (_, i) => ({
    skuId: i + 1,
    productName: `茶叶 ${i + 1}`,
    quantity: 1,
  }));
  get.mockReset().mockResolvedValue({
    list,
    total: 201,
    productTypeCount: 201,
    orderCount: 1,
    productCount: 201,
    amount: 0,
  });
  const print = vi.fn();
  vi.stubGlobal('print', print);
  const host = document.createElement('div');
  const app = createApp(Report);
  app.directive('access', {});
  for (const tag of ['a-table', 'a-table-column'])
    app.component(tag, () => null);
  try {
    app.mount(host);
    const button = [...host.querySelectorAll('button')].find(
      (item) => item.textContent?.replaceAll(/\s/g, '') === '打印',
    );
    expect(button).toBeDefined();
    button!.click();
    await vi.waitFor(() => expect(print).toHaveBeenCalledOnce());
    expect(get).toHaveBeenCalledWith(`/trade/report/${type}/print`, {
      params: filters,
    });
    const rows = document.querySelectorAll('.report-print-area tbody tr');
    expect(rows).toHaveLength(201);
    expect(rows[200]?.textContent).toContain('茶叶 201');
  } finally {
    window.dispatchEvent(new Event('afterprint'));
    app.unmount();
    vi.unstubAllGlobals();
  }
});
