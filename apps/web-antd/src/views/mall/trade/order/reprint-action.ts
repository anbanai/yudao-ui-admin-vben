import type { MallOrderApi } from '#/api/mall/trade/order';

import { useRouter } from 'vue-router';

import { useAccess } from '@vben/access';
import { DeliveryTypeEnum, TradeOrderStatusEnum } from '@vben/constants';

export function useOrderReprintAction() {
  const router = useRouter();
  const { hasAccessByCodes } = useAccess();
  return (order: MallOrderApi.Order) => ({
    label: '补打面单',
    auth: [
      'trade:logistics:sf-waybill:query',
      'trade:logistics:sf-waybill:reprint',
    ],
    ifShow:
      !!order.id &&
      order.deliveryType === DeliveryTypeEnum.EXPRESS.type &&
      order.status !== TradeOrderStatusEnum.UNPAID.status &&
      order.status !== TradeOrderStatusEnum.CANCELED.status &&
      hasAccessByCodes(['trade:logistics:sf-waybill:query']) &&
      hasAccessByCodes(['trade:logistics:sf-waybill:reprint']) &&
      order.sfWaybillAvailable === true,
    onClick: () =>
      router.push({
        name: 'TradeSfLogisticsWaybills',
        query: { orderId: String(order.id) },
      }),
  });
}
