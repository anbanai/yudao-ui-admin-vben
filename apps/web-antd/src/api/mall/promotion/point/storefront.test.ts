import { expect, it, vi } from 'vitest';

import {
  getStorefrontPointList,
  getStorefrontPointPage,
  getStorefrontSpus,
} from './storefront';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@vben/hooks', () => ({ isTenantEnable: () => true }));
vi.mock('@vben/stores', () => ({
  useAccessStore: () => ({ tenantId: 1, visitTenantId: 2 }),
}));
vi.mock('@vben/request', () => ({
  RequestClient: class {
    get = get;
  },
}));

it('loads the same storefront data as a visitor to the selected tenant', async () => {
  get.mockResolvedValue({ data: { code: 0, data: [] } });
  await getStorefrontPointPage(2, 50);
  await getStorefrontPointList([3, 7]);
  await getStorefrontSpus([8, 9]);
  const headers = { 'tenant-id': 2 };
  expect(get.mock.calls).toEqual([
    [
      '/app-api/promotion/point-activity/page',
      { headers, params: { pageNo: 2, pageSize: 50 } },
    ],
    [
      '/app-api/promotion/point-activity/list-by-ids',
      { headers, params: { ids: '3,7' } },
    ],
    ['/app-api/product/spu/list-by-ids', { headers, params: { ids: '8,9' } }],
  ]);
  get.mockResolvedValue({ data: { code: 500, msg: '服务暂不可用' } });
  await expect(getStorefrontPointPage(1, 50)).rejects.toThrow('服务暂不可用');
});
