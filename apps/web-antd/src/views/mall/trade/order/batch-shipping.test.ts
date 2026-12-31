import type { MallSfLogisticsApi } from '#/api/mall/trade/logistics/sf';
import type { MallOrderApi } from '#/api/mall/trade/order';

import { DeliveryTypeEnum, TradeOrderStatusEnum } from '@vben/constants';

import { describe, expect, it } from 'vitest';

import { getDeviceConnectionState } from '../logistics/sf/devices/setup-state';
import {
  combinationStatusLabel,
  orderAfterSaleLabel,
  shippableSubOrders,
} from './after-sale-status';
import {
  getSfDeliverySubOrders,
  isBatchSfOrderSelectable,
  isBatchSizeValid,
  summarizeBatchResults,
} from './batch-shipping';

const baseOrder: MallOrderApi.Order = {
  id: 1,
  status: TradeOrderStatusEnum.UNDELIVERED.status,
  deliveryType: DeliveryTypeEnum.EXPRESS.type,
  refundStatus: 0,
};
const WECHAT_TERMINAL = 20;

describe('order batch SF shipping helpers', () => {
  it('allows undelivered express orders from any channel', () => {
    expect(isBatchSfOrderSelectable({ ...baseOrder, terminal: 1 })).toBe(true);
    expect(
      isBatchSfOrderSelectable({ ...baseOrder, terminal: WECHAT_TERMINAL }),
    ).toBe(true);
  });

  it.each([
    {
      status: TradeOrderStatusEnum.DELIVERED.status,
      deliveryType: DeliveryTypeEnum.EXPRESS.type,
    },
    {
      status: TradeOrderStatusEnum.UNDELIVERED.status,
      deliveryType: DeliveryTypeEnum.PICK_UP.type,
    },
    {
      status: TradeOrderStatusEnum.UNDELIVERED.status,
      deliveryType: DeliveryTypeEnum.EXPRESS.type,
      refundStatus: 10,
    },
    {
      status: TradeOrderStatusEnum.UNDELIVERED.status,
      deliveryType: DeliveryTypeEnum.EXPRESS.type,
      refundStatus: 20,
    },
    {
      status: TradeOrderStatusEnum.UNDELIVERED.status,
      deliveryType: DeliveryTypeEnum.EXPRESS.type,
      refundStatus: undefined,
    },
  ])('rejects non-eligible order %#', (order) => {
    expect(isBatchSfOrderSelectable({ ...baseOrder, ...order })).toBe(false);
  });

  it('blocks shipping a fully claimed order and allows its actionable sibling', () => {
    const claimed = { afterSaleStatus: 10 };
    expect(isBatchSfOrderSelectable({ ...baseOrder, items: [claimed] })).toBe(
      false,
    );
    expect(
      isBatchSfOrderSelectable({
        ...baseOrder,
        items: [claimed, { afterSaleStatus: 0 }],
      }),
    ).toBe(true);
  });

  it('offers the pending sibling and reports a fully refunded order on both order views', () => {
    const refunded = {
      id: 1,
      status: 40,
      afterSaleStatus: 20,
      refundStatus: 20,
    };
    const applying = {
      id: 2,
      status: 10,
      afterSaleStatus: 10,
      refundStatus: 0,
    };
    const ready = { id: 3, status: 10, afterSaleStatus: 0, refundStatus: 0 };
    const partiallyRefunded = { ...ready, id: 4, refundStatus: 10 };
    expect(
      shippableSubOrders({
        subOrders: [refunded, applying, ready, partiallyRefunded],
      }),
    ).toEqual([ready, partiallyRefunded]);
    const legacy = { ...partiallyRefunded, afterSaleStatus: 10 };
    const mixed = [0, 20].map((afterSaleStatus) => ({
      subOrderId: 4,
      afterSaleStatus,
    }));
    expect(shippableSubOrders({ subOrders: [legacy], items: mixed })).toEqual([
      legacy,
    ]);
    expect(
      shippableSubOrders({
        subOrders: [legacy],
        items: [...mixed, { subOrderId: 4, afterSaleStatus: 10 }],
      }),
    ).toEqual([]);
    expect(orderAfterSaleLabel(40, [refunded])).toBe('已退款');
    expect(orderAfterSaleLabel(30, [{ afterSaleStatus: 30 }])).toBe('已换货');
    expect(orderAfterSaleLabel(10, [applying, ready])).toBe('');
  });

  it('previews only undelivered fulfillments matching both merchant and card', () => {
    const west = { id: 11, status: 10, merchantId: 3, shippingCardId: 12 };
    const east = { id: 12, status: 10, merchantId: 3, shippingCardId: 13 };
    const other = { id: 13, status: 10, merchantId: 4, shippingCardId: 14 };
    const shipped = { ...west, id: 14, status: 20 };
    const order = { ...baseOrder, subOrders: [west, east, other, shipped] };
    expect(getSfDeliverySubOrders(order)).toEqual([west, east, other]);
    expect(getSfDeliverySubOrders(order, { merchantId: 3 })).toEqual([
      west,
      east,
    ]);
    expect(getSfDeliverySubOrders(order, { shippingCardId: 12 })).toEqual([
      west,
    ]);
    expect(
      getSfDeliverySubOrders(order, { merchantId: 3, shippingCardId: 14 }),
    ).toEqual([]);
    expect(getSfDeliverySubOrders(baseOrder, { merchantId: 3 })).toEqual([]);
  });

  it('accepts at most 100 selected orders', () => {
    expect(isBatchSizeValid(1)).toBe(true);
    expect(isBatchSizeValid(100)).toBe(true);
    expect(isBatchSizeValid(101)).toBe(false);
    expect(isBatchSizeValid(0)).toBe(false);
  });

  it('classifies device heartbeat within 60 seconds as online', () => {
    const now = Date.parse('2026-09-02T00:00:00.000Z');
    expect(
      getDeviceConnectionState(
        { lastPollTime: '2026-09-01T23:59:30.000Z' },
        now,
      ),
    ).toBe('online');
    expect(
      getDeviceConnectionState(
        { lastPollTime: '2026-09-01T23:58:59.000Z' },
        now,
      ),
    ).toBe('offline');
    expect(getDeviceConnectionState({ lastPollTime: now - 10_000 }, now)).toBe(
      'online',
    );
    expect(getDeviceConnectionState({}, now)).toBe('unconnected');
  });

  it('summarizes newly queued, reused, and failed results', () => {
    const result = summarizeBatchResults([
      { printStatus: 'PENDING', reused: false },
      { printStatus: 'ACCEPTED', reused: true },
      { status: 'FAILED', errorMessage: '取号失败', reused: false },
      { status: 'UNKNOWN', reused: false },
    ] as MallSfLogisticsApi.Waybill[]);

    expect(result).toEqual({ total: 4, queued: 1, reused: 1, failed: 2 });
  });
});

it('shows the outcome of the actual group record', () => {
  expect(
    [0, 1, 2, undefined].map((status) => combinationStatusLabel(status)),
  ).toEqual(['拼团中', '拼团成功', '拼团失败', '']);
});
