import type { MallOrderApi } from '#/api/mall/trade/order';

export function orderAfterSaleLabel(
  status?: number,
  items?: MallOrderApi.OrderItem[],
) {
  if (!items?.length) return '';
  if (items.every((item) => item.afterSaleStatus === 20)) return '已退款';
  if (items.every((item) => item.afterSaleStatus === 30)) return '已换货';
  if (
    items.every((item) => [10, 20, 30].includes(item.afterSaleStatus ?? 0)) &&
    items.some((item) => [10, 20].includes(item.afterSaleStatus ?? 0))
  )
    return '售后中';
  if (status === 10) {
    const pending = items.filter(
      (item) =>
        (item.subOrderId ?? null) === null || item.subOrderStatus === 10,
    );
    if (pending.some((item) => !item.afterSaleStatus)) return '';
    if (pending.some((item) => item.afterSaleStatus === 10)) return '售后中';
    return '部分已发货';
  }
  return '';
}

export function shippableSubOrders(order?: MallOrderApi.Order) {
  return (order?.subOrders ?? []).filter((sub) => {
    if (sub.status !== 10 || ![0, 10].includes(sub.refundStatus ?? -1))
      return false;
    const items = order?.items?.filter(
      (item) => typeof sub.id === 'number' && item.subOrderId === sub.id,
    );
    if (items?.length && sub.refundStatus === 10) {
      return (
        items.some((item) => !item.afterSaleStatus) &&
        items.every((item) => item.afterSaleStatus !== 10)
      );
    }
    return (sub.afterSaleStatus ?? 0) === 0;
  });
}

export function combinationStatusLabel(status?: number) {
  return status === undefined
    ? ''
    : (['拼团中', '拼团成功', '拼团失败'][status] ?? '');
}
