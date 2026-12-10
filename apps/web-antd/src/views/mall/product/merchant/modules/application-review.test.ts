import { createApp } from 'vue';

import { afterEach, expect, it, vi } from 'vitest';

import ApplicationReview from './application-review.vue';

const mocks = vi.hoisted(() => ({
  rights: [] as string[],
  getTypes: vi.fn(async () => ({ list: [] })),
  getConfig: vi.fn(),
}));
const pending = {
  id: 2,
  merchantId: 5,
  versionNo: 2,
  status: 10,
  merchantStatus: 10,
  name: '测试店铺',
  businessTypes: [],
  qualifications: [],
  agreementVersion: '审阅-v2',
};
vi.mock('@vben/access', () => ({
  useAccess: () => ({
    hasAccessByCodes: (codes: string[]) =>
      codes.some((code) => mocks.rights.includes(code)),
  }),
}));
vi.mock('#/api/mall/product/merchant', () => ({
  getMerchantApplicationPage: async () => ({ list: [pending], total: 1 }),
  getMerchantApplication: async () => pending,
  getMerchantBusinessTypePage: mocks.getTypes,
  getAdminMerchantApplicationHistory: async () => [pending],
  getMerchantApplicationReviewRecords: async () => [],
  MerchantStatus: {
    DRAFT: 0,
    PENDING: 10,
    APPROVED: 20,
    REJECTED: 30,
    FROZEN: 40,
    CHANGE_PENDING: 50,
    CHANGE_REJECTED: 60,
  },
}));
vi.mock('#/api/mall/trade/logistics/sf', () => ({
  getMerchantSfConfig: mocks.getConfig,
}));
afterEach(() => {
  vi.clearAllMocks();
});

it.each([true, false])(
  '仅有查询权限可查看签署版本，审核按钮按权限显示（审核权限 %s）',
  async (reviewer) => {
    mocks.rights = reviewer
      ? ['product:merchant:query', 'product:merchant:review']
      : ['product:merchant:query'];
    const host = document.createElement('div');
    document.body.append(host);
    const app = createApp(ApplicationReview);
    try {
      app.mount(host);
      const view = () =>
        [...host.querySelectorAll('button')].find((item) =>
          item.textContent.includes('查看申请'),
        );
      await vi.waitFor(() => expect(view()).toBeDefined());
      view()!.click();
      await vi.waitFor(() =>
        expect(document.body.textContent).toContain('审阅-v2'),
      );
      expect(document.body.textContent?.includes('通过申请')).toBe(reviewer);
      expect(document.body.textContent?.includes('退回补充')).toBe(reviewer);
      expect(mocks.getTypes).not.toHaveBeenCalled();
      expect(mocks.getConfig).not.toHaveBeenCalled();
    } finally {
      app.unmount();
      host.remove();
    }
  },
);
