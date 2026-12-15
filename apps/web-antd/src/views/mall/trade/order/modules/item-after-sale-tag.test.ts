import { createApp, h } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';

import { expect, it, vi } from 'vitest';

import mallRoutes from '#/router/routes/modules/mall';

import ItemAfterSaleTag from './item-after-sale-tag.vue';

const hasAccessByCodes = vi.hoisted(() => vi.fn());
vi.mock('@vben/access', () => ({ useAccess: () => ({ hasAccessByCodes }) }));
vi.mock('#/components/dict-tag', () => ({
  DictTag: ({ value }: { value: number }) => h('span', String(value)),
}));
vi.mock('#/views/mall/trade/afterSale/detail/index.vue', () => ({
  default: {},
}));

it('opens the clicked item’s after-sale case without triggering the order row', async () => {
  hasAccessByCodes.mockReturnValue(true);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: {} }, ...mallRoutes],
  });
  await router.push('/');
  const items = [
    { id: 1, afterSaleStatus: 10, afterSaleId: 101 },
    { id: 2, afterSaleStatus: 0 },
    { id: 3, afterSaleStatus: 10, afterSaleId: 103 },
    { id: 4, afterSaleStatus: 10 },
    { id: 5, afterSaleStatus: 20, afterSaleId: 105 },
    { id: 6, afterSaleStatus: 10, afterSaleId: 0 },
    { id: 7, afterSaleStatus: 10, afterSaleId: -1 },
  ];
  const row = document.createElement('div');
  const onRowClick = vi.fn();
  row.addEventListener('click', onRowClick);
  const app = createApp(() =>
    items.map((item) => h(ItemAfterSaleTag, { item })),
  );
  app.use(router).mount(row);
  try {
    const links = row.querySelectorAll('a');
    expect(Array.from(links, (link) => link.getAttribute('href'))).toEqual([
      '/mall/trade/after-sale/detail/101',
      '/mall/trade/after-sale/detail/103',
    ]);
    links[1]!.click();
    await vi.waitFor(() =>
      expect(router.currentRoute.value.params.id).toBe('103'),
    );
    expect(onRowClick).not.toHaveBeenCalled();
  } finally {
    app.unmount();
  }
});

it('keeps the status visible without a link when access is denied', () => {
  hasAccessByCodes.mockReturnValue(false);
  const row = document.createElement('div');
  const app = createApp(ItemAfterSaleTag, {
    item: { afterSaleStatus: 10, afterSaleId: 101 },
  });
  app.mount(row);
  try {
    expect(hasAccessByCodes).toHaveBeenLastCalledWith([
      'trade:after-sale:query',
    ]);
    expect(row.textContent).toBe('10');
    expect(row.querySelector('a')).toBeNull();
  } finally {
    app.unmount();
  }
});
