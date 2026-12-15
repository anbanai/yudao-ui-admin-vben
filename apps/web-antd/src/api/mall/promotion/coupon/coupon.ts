import type { PageParam, PageResult } from '@vben/request';

import { requestClient } from '#/api/request';

export namespace MallCouponApi {
  /** 优惠券 */
  export interface Coupon {
    id: number; // 优惠券编号
    name: string; // 优惠券名称
    status: number; // 优惠券状态
    issueType: number; // 实际发放来源
    type: number; // 优惠券类型
    price: number; // 优惠券金额
    usePrice: number; // 使用门槛
    productScope: number; // 商品范围
    productSpuIds: number[]; // 商品编号数组
    validityType: number; // 有效期类型
    validStartTime: Date; // 固定日期-生效开始时间
    validEndTime: Date; // 固定日期-生效结束时间
    fixedStartTerm: number; // 领取日期-开始天数
    fixedEndTerm: number; // 领取日期-结束天数
    takeLimitCount: number; // 每人限领个数
    usePriceEnabled: boolean; // 是否设置满多少金额可用
    productCategoryIds: number[]; // 商品分类编号数组
  }

  /** 发送优惠券 */
  export interface CouponSendReqVO {
    templateId: number; // 优惠券编号
    userIds?: number[]; // 用户编号数组
    mobiles?: string[];
    tagIds?: number[];
    idempotencyKey: string;
  }
  export interface SendBatch {
    id: number;
    templateId: number;
    operatorId?: number;
    status: number; // 0 PENDING / 1 SUCCEEDED / 2 FAILED / 3 CANCELED
    totalCount: number;
    successCount: number;
    failureCount: number;
    mobileSnapshot: string;
    userSnapshot: string;
    templateSnapshot: string;
    failureDetails: string;
  }
}

/** 删除优惠劵 */
export function deleteCoupon(id: number) {
  return requestClient.delete(`/promotion/coupon/delete?id=${id}`);
}

/** 获得优惠劵分页 */
export function getCouponPage(params: PageParam) {
  return requestClient.get<PageResult<MallCouponApi.Coupon>>(
    '/promotion/coupon/page',
    { params },
  );
}

/** 预检不发券，确认后只提交已冻结的批次。 */
export function previewCouponSend(data: MallCouponApi.CouponSendReqVO) {
  return requestClient.post<MallCouponApi.SendBatch>(
    '/promotion/coupon/send-preview',
    data,
  );
}
export function submitCouponSend(batchId: number) {
  return requestClient.post<MallCouponApi.SendBatch>(
    `/promotion/coupon/send-submit?batchId=${batchId}`,
  );
}
export function getCouponSendBatch(id: number) {
  return requestClient.get<MallCouponApi.SendBatch>(
    '/promotion/coupon/send-batch',
    { params: { id } },
  );
}

/** 持锁作废待提交批次；如果原提交已完成，需查询其真实终态。 */
export function cancelCouponSendBatch(batchId: number) {
  return requestClient.post<MallCouponApi.SendBatch>(
    `/promotion/coupon/send-cancel?batchId=${batchId}`,
  );
}
