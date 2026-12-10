import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  disagreeAfterSale,
  getReturnShipmentTraces,
  manualReturnShipment,
  refuseAfterSale,
} from './index';

const { get, post, put } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
}));

vi.mock('#/api/request', () => ({
  requestClient: { get, post, put },
}));

describe('mall after-sale api', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    put.mockResolvedValue(true);
  });

  it('submits the original waybill and reason with its correction', async () => {
    const correction = {
      logisticsId: 9,
      logisticsNo: 'NEW',
      previousLogisticsId: 8,
      previousLogisticsNo: 'OLD',
      correctionReason: '单号录入错误',
    };
    await manualReturnShipment(7, correction);
    expect(post).toHaveBeenCalledWith(
      '/trade/after-sale/7/return-shipment/manual',
      correction,
    );
  });

  it('requests carrier traces for the selected after-sale', async () => {
    await getReturnShipmentTraces(7);
    expect(get).toHaveBeenCalledWith(
      '/trade/after-sale/7/return-shipment/traces',
    );
  });

  it('refuseAfterSale sends id and refuseMemo as query params', async () => {
    await refuseAfterSale(7, '包装破损');

    expect(put).toHaveBeenCalledOnce();
    expect(put).toHaveBeenCalledWith('/trade/after-sale/refuse', undefined, {
      params: { id: 7, refuseMemo: '包装破损' },
    });
  });

  it('disagreeAfterSale submits the auditReason in the request body', async () => {
    await disagreeAfterSale({ id: 6, auditReason: '不符合退货条件' });

    expect(put).toHaveBeenCalledOnce();
    expect(put).toHaveBeenCalledWith('/trade/after-sale/disagree', {
      id: 6,
      auditReason: '不符合退货条件',
    });
  });
});
