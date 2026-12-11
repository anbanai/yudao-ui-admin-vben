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

export function getOrderRemarkItems({
  remark,
  subOrders,
  userRemark,
}: OrderRemarks): OrderRemarkItem[] {
  const items: OrderRemarkCandidate[] = [
    { key: 'merchant', label: '商家备注', content: remark },
    { key: 'user', label: '用户备注', content: userRemark },
    ...(subOrders ?? []).map((sub, index) => {
      const merchant =
        sub.merchantName?.trim() ||
        (sub.merchantId === undefined || sub.merchantId === null
          ? ''
          : `商家 #${sub.merchantId}`);
      return {
        key: `sub-${sub.id ?? index}`,
        label: merchant ? `买家留言（${merchant}）` : '买家留言',
        content: sub.buyerRemark,
      };
    }),
  ];

  return items.filter(
    (item): item is OrderRemarkItem =>
      typeof item.content === 'string' && item.content.trim().length > 0,
  );
}
