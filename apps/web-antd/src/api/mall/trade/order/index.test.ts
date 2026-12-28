import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  exportOrder,
  getOrderFilterOptions,
  getOrderPage,
  reopenAfterSale,
  retryWechatShipping,
} from './index';

const requestClient = vi.hoisted(() => ({
  download: vi.fn(),
  get: vi.fn(),
  put: vi.fn(),
}));

vi.mock('#/api/request', () => ({ requestClient }));

describe('mall trade order api', () => {
  beforeEach(() => {
    requestClient.download.mockReset();
    requestClient.get.mockReset();
    requestClient.put.mockReset();
  });

  it('loads fulfillment filter choices with optional merchant scope', () => {
    getOrderFilterOptions();
    getOrderFilterOptions({ merchantId: 3 });
    expect(requestClient.get).toHaveBeenNthCalledWith(
      1,
      '/trade/order/filter-options',
      { params: {} },
    );
    expect(requestClient.get).toHaveBeenNthCalledWith(
      2,
      '/trade/order/filter-options',
      { params: { merchantId: 3 } },
    );
  });

  it('passes merchant and card IDs through to the order page', () => {
    const params = {
      pageNo: 1,
      pageSize: 20,
      merchantId: 3,
      shippingCardId: 12,
    };
    getOrderPage(params);
    expect(requestClient.get).toHaveBeenCalledWith('/trade/order/page', {
      params,
    });
  });

  it('exports all orders matching the current filters', () => {
    const params = {
      createTime: ['2026-09-01 00:00:00', '2026-09-19 23:59:59'],
      spuName: '智能手表',
      merchantId: 3,
      shippingCardId: 12,
    };

    exportOrder(params);

    expect(requestClient.download).toHaveBeenCalledWith(
      '/trade/order/export-excel',
      { params },
    );
  });

  it('reopens the parent order without submitting a client deadline', () => {
    reopenAfterSale(12);
    expect(requestClient.put).toHaveBeenCalledWith(
      '/trade/order/reopen-after-sale',
      undefined,
      { params: { id: 12 } },
    );
  });

  it('queues WeChat shipping retry for the selected fulfillment suborder', () => {
    retryWechatShipping(10, 15);
    retryWechatShipping(10);

    expect(requestClient.put).toHaveBeenNthCalledWith(
      1,
      '/trade/order/retry-wechat-shipping',
      undefined,
      { params: { id: 10, subOrderId: 15 } },
    );
    expect(requestClient.put).toHaveBeenNthCalledWith(
      2,
      '/trade/order/retry-wechat-shipping',
      undefined,
      { params: { id: 10 } },
    );
  });
});
