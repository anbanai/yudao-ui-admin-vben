import { describe, expect, it, vi } from 'vitest';

import { merchantRequestClient } from '#/api/request';

import {
  createMerchantTemplate,
  deleteMerchantTemplate,
  getMerchantSimpleTemplates,
  getMerchantTemplate,
  getMerchantTemplateAreas,
  getMerchantTemplatePage,
  updateMerchantTemplate,
} from './express-template';

vi.mock('#/api/request', () => ({
  merchantRequestClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('merchant freight template requests', () => {
  const base = '/trade/merchant/delivery/express-template';

  it('queries the authenticated merchant’s templates and areas', async () => {
    const page = { pageNo: 1, pageSize: 10 };
    await getMerchantTemplatePage(page);
    await getMerchantSimpleTemplates();
    await getMerchantTemplateAreas();
    await getMerchantTemplate(7);
    expect(vi.mocked(merchantRequestClient.get).mock.calls).toEqual([
      [`${base}/page`, { params: page }],
      [`${base}/list-all-simple`],
      [`${base}/area-tree`],
      [`${base}/get`, { params: { id: 7 } }],
    ]);
  });

  it('writes with the merchant client and includes the selected card and owner', async () => {
    const data = {
      id: 7,
      name: '运费',
      chargeMode: 1,
      sort: 0,
      charges: [],
      frees: [],
      merchantId: 8,
      billingCardId: 9,
    };
    await createMerchantTemplate(data);
    await updateMerchantTemplate(data);
    await deleteMerchantTemplate(data.id);
    expect(merchantRequestClient.post).toHaveBeenCalledWith(
      `${base}/create`,
      data,
    );
    expect(merchantRequestClient.put).toHaveBeenCalledWith(
      `${base}/update`,
      data,
    );
    expect(merchantRequestClient.delete).toHaveBeenCalledWith(
      `${base}/delete`,
      { params: { id: 7 } },
    );
  });
});
