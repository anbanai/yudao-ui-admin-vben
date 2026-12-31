import type { PageParam, PageResult } from '@vben/request';

import type { MallOrderApi } from '#/api/mall/trade/order';

import { requestClient } from '#/api/request';

export namespace MallAfterSaleApi {
  /** 交易售后 */
  export interface AfterSale {
    id?: number; // 售后编号
    no?: string; // 售后单号
    status?: number; // 退款状态
    way?: number; // 售后方式
    type?: number; // 售后类型
    userId?: number; // 用户编号
    applyReason?: string; // 申请原因
    applyDescription?: string; // 补充描述
    applyPicUrls?: string[]; // 补充凭证图片
    orderId?: number; // 交易订单编号
    orderNo?: string; // 订单流水号
    orderItemId?: number; // 交易订单项编号
    spuId?: number; // 商品 SPU 编号
    spuName?: string; // 商品 SPU 名称
    skuId?: number; // 商品 SKU 编号
    properties?: {
      propertyId?: number; // 属性的编号
      propertyName?: string; // 属性的名称
      valueId?: number; // 属性值的编号
      valueName?: string; // 属性值的名称
    }[]; // 属性数组
    picUrl?: string; // 商品图片
    count?: number; // 退货商品数量
    auditTime?: Date; // 审批时间
    auditUserId?: number; // 审批人
    auditReason?: string; // 审批备注
    refundPrice?: number; // 退款金额，单位：分
    payRefundId?: number; // 支付退款编号
    payRefundStatus?: number; // 支付渠道退款状态
    refundTime?: Date; // 退款时间
    logisticsId?: number; // 退货物流公司编号
    logisticsName?: string; // 退货物流公司
    logisticsNo?: string; // 退货物流单号
    returnShipment?: ReturnShipment; // 上门取件逆向物流
    deliveryTime?: Date; // 退货时间
    receiveTime?: Date; // 收货时间
    receiveReason?: string; // 收货备注
    exchangeLogisticsId?: number; // 换货物流公司编号
    exchangeLogisticsName?: string; // 换货物流公司名称
    exchangeLogisticsNo?: string; // 换货运单号
    exchangeDeliveryTime?: Date; // 换货发货时间
    exchangeReceiveTime?: Date; // 买家收货时间
    order?: OriginalOrder; // 原始订单摘要
    orderItem?: MallOrderApi.OrderItem; // 关联订单项
    logs?: any[]; // 关联售后日志
  }

  export interface OriginalOrder {
    no?: string;
    status?: number;
    type?: number;
    terminal?: number;
    createTime?: number | string;
    payStatus?: boolean;
    payChannelName?: string;
    payTime?: number | string;
    payPrice?: number;
    refundPrice?: number;
    deliveryType?: number;
    receiverName?: string;
    receiverMobile?: string;
    receiverAreaName?: string;
    receiverDetailAddress?: string;
    shipment?: OrderShipment;
  }

  export interface OrderShipment {
    status?: number;
    deliveryTime?: number | string;
    receiveTime?: number | string;
    noExpress?: boolean;
    carrier?: string;
    maskedWaybillNo?: string;
    trackStatus?: string;
    trackTime?: number | string;
  }

  export interface ReturnShipment {
    id?: number;
    provider?: string;
    providerOrderNo?: string;
    waybillNo?: string;
    status?: string;
    statusName?: string;
    feePayer?: string;
    feePayerName?: string;
    estimatedFee?: number;
    actualFee?: number;
    refundDeductedFee?: number;
    appointmentTime?: number | string;
    pickupContactName?: string;
    pickupContactMobile?: string;
    pickupAddress?: string;
    returnAddress?: string;
    errorMessage?: string;
    traces?: {
      content?: string;
      description?: string;
      location?: string;
      occurredTime?: number | string;
      // Legacy aliases kept for older provider payloads.
      operateTime?: number | string;
    }[];
  }

  /** 拒绝售后请求 */
  export interface AfterSaleDisagreeReqVO {
    /** 售后编号 */
    id: number;
    /** 审批备注 */
    auditReason: string;
  }
}

/** 获得交易售后分页 */
export function getAfterSalePage(params: PageParam) {
  return requestClient.get<PageResult<MallAfterSaleApi.AfterSale>>(
    '/trade/after-sale/page',
    { params },
  );
}

/** 获得交易售后详情 */
export function getAfterSale(id: number) {
  return requestClient.get<MallAfterSaleApi.AfterSale>(
    `/trade/after-sale/get-detail?id=${id}`,
  );
}

/** 查询售后商品对应的原始订单物流 */
export function getAfterSaleOrderShipment(id: number) {
  return requestClient.get<MallAfterSaleApi.OrderShipment | null>(
    `/trade/after-sale/${id}/order-shipment`,
  );
}

/** 同意售后 */
export function agreeAfterSale(id: number) {
  return requestClient.put(`/trade/after-sale/agree?id=${id}`);
}

/** 拒绝售后 */
export function disagreeAfterSale(
  data: MallAfterSaleApi.AfterSaleDisagreeReqVO,
) {
  return requestClient.put('/trade/after-sale/disagree', data);
}

/** 确认收货 */
export function receiveAfterSale(id: number) {
  return requestClient.put(`/trade/after-sale/receive?id=${id}`);
}

/** 登记换货替换品运单 */
export function registerExchangeShipment(data: {
  id: number;
  logisticsId: number;
  logisticsNo: string;
}) {
  return requestClient.put('/trade/after-sale/exchange-shipment', data);
}

/** 拒绝收货 */
export function refuseAfterSale(id: number, refuseMemo: string) {
  return requestClient.put('/trade/after-sale/refuse', undefined, {
    params: { id, refuseMemo },
  });
}

/** 确认退款 */
export function refundAfterSale(id: number) {
  return requestClient.put(`/trade/after-sale/refund?id=${id}`);
}

/** 查询售后逆向物流单 */
export function getReturnShipment(id: number) {
  return requestClient.get<MallAfterSaleApi.ReturnShipment>(
    `/trade/after-sale/${id}/return-shipment`,
  );
}

/** 查询售后逆向物流轨迹 */
export async function getReturnShipmentTraces(id: number) {
  // 空结果的查询方式和原因码在 msg 中。读取完整响应时需要显式校验业务码。
  const result = await requestClient.get<{
    code: number;
    data: MallAfterSaleApi.ReturnShipment['traces'];
    msg?: string;
  }>(`/trade/after-sale/${id}/return-shipment/traces`, {
    responseReturn: 'body',
  });
  if (result?.code !== 0 || !Array.isArray(result.data)) {
    throw new Error('查询退货轨迹失败');
  }
  return { emptyReason: result.msg, traces: result.data };
}

/** 重试创建逆向物流单 */
export function retryReturnShipment(id: number) {
  return requestClient.post(`/trade/after-sale/${id}/return-shipment/retry`);
}

/** 取消未揽收的逆向物流单 */
export function cancelReturnShipment(id: number) {
  return requestClient.post(`/trade/after-sale/${id}/return-shipment/cancel`);
}

/** 人工补录退货物流 */
export function manualReturnShipment(
  id: number,
  data: {
    correctionReason?: string;
    logisticsId: number;
    logisticsNo: string;
    previousLogisticsId?: number;
    previousLogisticsNo?: string;
  },
) {
  return requestClient.post(
    `/trade/after-sale/${id}/return-shipment/manual`,
    data,
  );
}
