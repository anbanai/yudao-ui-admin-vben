import type { MallSfLogisticsApi } from '#/api/mall/trade/logistics/sf';
import type { MallOrderApi } from '#/api/mall/trade/order';

import { DeliveryTypeEnum, TradeOrderStatusEnum } from '@vben/constants';

import { isPrintTaskQueued } from '../logistics/sf/delivery-status';
import { orderAfterSaleLabel, shippableSubOrders } from './after-sale-status';

export interface BatchResultSummary {
  total: number;
  queued: number;
  reused: number;
  failed: number;
}

export function isBatchSfOrderSelectable(order: MallOrderApi.Order) {
  return (
    order.status === TradeOrderStatusEnum.UNDELIVERED.status &&
    order.deliveryType === DeliveryTypeEnum.EXPRESS.type &&
    order.refundStatus === 0 &&
    !orderAfterSaleLabel(order.status, order.items)
  );
}

/** Order checkbox eligibility is evaluated against the selected merchant's suborder. */
export function isBatchSfMerchantOrderSelectable(
  order: MallOrderApi.Order,
  merchantId?: number,
  shippingCardId?: number,
) {
  return (
    merchantId !== undefined &&
    order.status === TradeOrderStatusEnum.UNDELIVERED.status &&
    order.deliveryType === DeliveryTypeEnum.EXPRESS.type &&
    shippableSubOrders(order).some(
      (sub) =>
        sub.merchantId === merchantId &&
        (shippingCardId === undefined || sub.shippingCardId === shippingCardId),
    )
  );
}

/** 用于打单预览，服务端还会独立检查同一履约范围。 */
export function getSfDeliverySubOrders(
  order: MallOrderApi.Order,
  filter: MallOrderApi.FulfillmentFilter = {},
) {
  return (order.subOrders || []).filter(
    (sub) =>
      sub.status === TradeOrderStatusEnum.UNDELIVERED.status &&
      (filter.merchantId === undefined ||
        sub.merchantId === filter.merchantId) &&
      (filter.shippingCardId === undefined ||
        sub.shippingCardId === filter.shippingCardId),
  );
}

export function isBatchSizeValid(count: number) {
  return count > 0 && count <= 100;
}

export function summarizeBatchResults(
  results: MallSfLogisticsApi.Waybill[],
): BatchResultSummary {
  let queued = 0;
  let reused = 0;
  let failed = 0;
  for (const result of results) {
    if (result.printStatus === 'SUCCESS') {
      reused += 1;
    } else if (!isPrintTaskQueued(result.printStatus)) {
      failed += 1;
    } else if (result.reused) {
      reused += 1;
    } else {
      queued += 1;
    }
  }
  return { total: results.length, queued, reused, failed };
}
