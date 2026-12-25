import type { MallOrderApi } from '#/api/mall/trade/order';

export interface OrderRemarkItem {
  key: string;
  label: string;
  content: string;
}

type OrderRemarks = Pick<
  MallOrderApi.Order,
  'remark' | 'subOrders' | 'userRemark'
>;

type OrderRemarkCandidate = Omit<OrderRemarkItem, 'content'> & {
  content?: string;
};

export function getOrderRemarkItems(
  { remark, subOrders, userRemark }: OrderRemarks,
  filter: MallOrderApi.FulfillmentFilter = {},
): OrderRemarkItem[] {
  const items: OrderRemarkCandidate[] = [
    { key: 'merchant', label: '整单备注（内部）', content: remark },
    { key: 'user', label: '用户备注', content: userRemark },
    ...(subOrders ?? []).flatMap((sub, index) => {
      if (
        filter.merchantId !== undefined &&
        (sub.merchantId !== filter.merchantId ||
          (filter.shippingCardId !== undefined &&
            sub.shippingCardId !== filter.shippingCardId))
      ) {
        return [];
      }
      const merchant =
        sub.merchantName?.trim() ||
        (sub.merchantId === undefined || sub.merchantId === null
          ? ''
          : `商家 #${sub.merchantId}`);
      const parcel = [merchant, sub.no].filter(Boolean).join(' · ');
      const key = `sub-${sub.id ?? index}`;
      return [
        {
          key,
          label: merchant ? `买家备注（${merchant}）` : '买家备注',
          content: sub.buyerRemark,
        },
        {
          key: `${key}-merchant`,
          label: parcel ? `商家备注（${parcel}）` : '商家备注',
          content: sub.merchantRemark,
        },
      ];
    }),
  ];

  return items.filter(
    (item): item is OrderRemarkItem =>
      typeof item.content === 'string' && item.content.trim().length > 0,
  );
}
