import { createApp, nextTick, reactive } from 'vue';

import { expect, it, vi } from 'vitest';

import { component } from './config';
import PromotionPoint from './index.vue';

const { byIds, page, spus } = vi.hoisted(() => ({
  byIds: vi.fn(),
  page: vi.fn(),
  spus: vi.fn(),
}));
vi.mock('#/api/mall/promotion/point/storefront', () => ({
  getStorefrontPointList: byIds,
  getStorefrontSpus: spus,
  getStorefrontPointPage: page,
}));
vi.mock('@vben/utils', () => ({ fenToYuan: (value: number) => value / 100 }));
vi.mock('ant-design-vue', () => ({ Image: { template: '<img />' } }));

it('defaults to manual selection and restores it after showing all enabled activities', async () => {
  const property = reactive({ ...component.property, activityIds: [7] });
  page.mockImplementation(async (pageNo, pageSize) => ({
    list: [
      { id: pageNo, spuId: pageNo, point: 100 },
      { id: 30, spuId: 30, point: 20 },
    ],
    total: pageSize + 1,
  }));
  spus.mockImplementation(async (ids: number[]) =>
    ids
      .filter((id) => id !== 30)
      .map((id) => ({ id, name: `兑换商品${id}`, status: 1 })),
  );
  byIds.mockResolvedValue([{ id: 7, spuId: 7, point: 200 }]);
  const host = document.createElement('div');
  const app = createApp(PromotionPoint, { property });
  app.mount(host);
  try {
    await vi.waitFor(() => expect(host.textContent).toContain('兑换商品7'));
    expect(byIds).toHaveBeenCalledWith([7]);
    expect(page).not.toHaveBeenCalled();
    property.sourceType = 'all';
    await vi.waitFor(() => expect(host.textContent).toContain('兑换商品2'));
    expect(host.textContent).toContain('兑换商品1');
    expect(host.textContent).not.toContain('兑换商品30');
    expect(page.mock.calls.map(([pageNo]) => pageNo)).toEqual([1, 2]);
    expect(byIds).toHaveBeenCalledTimes(1);
    delete property.sourceType;
    await vi.waitFor(() => expect(host.textContent).toContain('兑换商品7'));
    expect(byIds).toHaveBeenCalledWith([7]);
    expect(host.textContent).not.toContain('兑换商品1');
    property.activityIds = [];
    await nextTick();
    expect(host.textContent).toBe('');
  } finally {
    app.unmount();
  }
});
