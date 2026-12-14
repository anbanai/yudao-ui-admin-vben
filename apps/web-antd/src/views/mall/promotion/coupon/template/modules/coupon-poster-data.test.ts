import { expect, it, vi } from 'vitest';

import { getCouponPromotionPosterProducts } from '#/api/mall/promotion/coupon/promotion';

import { getCouponPosterProducts } from './coupon-poster-data';

vi.mock('#/api/mall/promotion/coupon/promotion', () => ({
  getCouponPromotionPosterProducts: vi.fn(),
}));

it('通过优惠券推广接口按模板 ID 获取海报商品', async () => {
  const products = [
    { id: 3, name: '春茶', picUrl: 'spring-tea.png' },
    { id: 1, name: '秋茶', picUrl: 'autumn-tea.png' },
  ];
  vi.mocked(getCouponPromotionPosterProducts).mockResolvedValue(products);

  await expect(getCouponPosterProducts(55)).resolves.toEqual(products);
  expect(getCouponPromotionPosterProducts).toHaveBeenCalledWith(55);
});
