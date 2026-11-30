export const AFTER_SALE_REFUND_WAY = 10;

export interface AfterSaleRefundActions {
  agreeAfterSale: (id: number) => Promise<unknown>;
  refundAfterSale: (id: number) => Promise<unknown>;
}

/** Approve an after-sale and immediately start payment refund for refund-only requests. */
export async function agreeAndRefundAfterSale(
  id: number,
  way: number | undefined,
  actions: AfterSaleRefundActions,
) {
  await actions.agreeAfterSale(id);
  if (way === AFTER_SALE_REFUND_WAY) {
    await actions.refundAfterSale(id);
  }
}

/** A failed channel attempt can be retried while the after-sale still awaits refund. */
export function refundAction(sale: {
  payRefundId?: number;
  payRefundStatus?: number;
  status?: number;
}) {
  if (sale.status !== 40) return undefined;
  if (!sale.payRefundId) return 'submit';
  return sale.payRefundStatus === 20 ? 'retry' : 'refresh';
}
