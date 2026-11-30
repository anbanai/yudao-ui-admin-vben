import { expect, it, vi } from 'vitest';

import { createOfflineProductDraft } from './index';

const post = vi.hoisted(() => vi.fn());
vi.mock('#/api/request', () => ({ requestClient: { post } }));

it('单件建为下架商品只调用专用下架建档接口', async () => {
  const merchantId = '9007199254740993';
  const draft = {
    batchId: 'batch',
    product: 'P',
    form: { brandId: 1, status: 0 },
    sourceByProperties: { '': 'S' },
  };
  post.mockResolvedValue('42');
  expect(await createOfflineProductDraft(merchantId, draft)).toBe('42');
  expect(post).toHaveBeenCalledExactlyOnceWith(
    '/product/youzan-import/create-unlisted',
    draft,
    { params: { merchantId } },
  );
});
