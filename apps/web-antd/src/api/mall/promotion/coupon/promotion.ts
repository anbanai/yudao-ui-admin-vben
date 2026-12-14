import { requestClient } from '#/api/request';

export interface CouponPromotion {
  id: number;
  templateId: number;
  source: string;
  channel: string;
  shortCode: string;
  miniProgramPath: string;
  takeCount: number;
}
export function createCouponPromotion(data: {
  channel?: string;
  idempotencyKey: string;
  source?: string;
  templateId: number;
}) {
  return requestClient.post<CouponPromotion>(
    '/promotion/coupon-promotion/create',
    data,
  );
}

export interface CouponPromotionPosterProduct {
  id: number;
  name: string;
  picUrl?: string;
}

export function getCouponPromotionPosterProducts(templateId: number) {
  return requestClient.get<CouponPromotionPosterProduct[]>(
    '/promotion/coupon-promotion/poster-products',
    { params: { templateId } },
  );
}
