import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  disagreeAfterSale,
  getReturnShipmentTraces,
  manualReturnShipment,
  refuseAfterSale,
  registerExchangeShipment,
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

  it('registers the replacement waybill on its after-sale case', async () => {
    const data = { id: 7, logisticsId: 9, logisticsNo: 'SF-EXCHANGE-01' };
    await registerExchangeShipment(data);
    expect(put).toHaveBeenCalledWith(
      '/trade/after-sale/exchange-shipment',
      data,
    );
  });

  it('requests carrier traces for the selected after-sale', async () => {
    const msg = '顺丰按客户订单号查询无轨迹，原因码：TEST_EMPTY';
    get.mockResolvedValueOnce({ code: 0, data: [], msg });
    await expect(getReturnShipmentTraces(7)).resolves.toEqual({
      emptyReason: msg,
      traces: [],
    });
    expect(get).toHaveBeenCalledWith(
      '/trade/after-sale/7/return-shipment/traces',
      { responseReturn: 'body' },
    );
  });

  it('rejects business errors and malformed traces instead of reporting no events', async () => {
    get.mockResolvedValueOnce({ code: 403, data: [] });
    get.mockResolvedValueOnce({ code: 0, data: null });
    await expect(getReturnShipmentTraces(7)).rejects.toThrow(
      '查询退货轨迹失败',
    );
    await expect(getReturnShipmentTraces(7)).rejects.toThrow(
      '查询退货轨迹失败',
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
