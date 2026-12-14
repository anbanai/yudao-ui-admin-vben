import type { MallCouponTemplateApi } from '#/api/mall/promotion/coupon/couponTemplate';

import { getCouponPromotionPosterProducts } from '#/api/mall/promotion/coupon/promotion';

export async function getCouponPosterProducts(
  templateId: MallCouponTemplateApi.CouponTemplate['id'],
) {
  return getCouponPromotionPosterProducts(templateId);
}

export type { CouponPromotionPosterProduct } from '#/api/mall/promotion/coupon/promotion';
