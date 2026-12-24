import { beforeEach, describe, expect, it, vi } from 'vitest';

import { updateSubOrderMerchantRemark } from './index';

const client = vi.hoisted(() => ({ put: vi.fn() }));

vi.mock('#/api/request', () => ({ requestClient: client }));

describe('sub-order merchant remark API', () => {
  beforeEach(() => vi.clearAllMocks());

  it('updates the merchant remark for one fulfillment order', async () => {
    const data = { id: 8, subOrderId: 21, merchantRemark: '仓库优先打包' };

    await updateSubOrderMerchantRemark(data);

    expect(client.put).toHaveBeenCalledWith(
      '/trade/order/update-sub-order-merchant-remark',
      data,
    );
  });
});
