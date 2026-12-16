import { PromotionProductScopeEnum } from '@vben/constants';

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';

import {
  expandProductScopeValues,
  getProductScopeValues,
  processCouponLoadData,
  processCouponSubmitData,
  useFormSchema,
} from './data';

describe('coupon template product scope', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it.each([2, 3])(
    'round-trips general coupon mode %s without changing coupon type',
    (generalProductScope) => {
      const template = {
        discountLimitPrice: 0,
        discountPrice: 100,
        generalProductScope,
        productScope: 1,
        productScopeValues: [21, 22],
        usePrice: 0,
      };
      const values = processCouponLoadData(template);
      expect(values.productSpuIds).toEqual([21, 22]);
      expect(processCouponSubmitData(values)).toMatchObject({
        generalProductScope,
        productScope: 1,
        productScopeValues: [21, 22],
      });
    },
  );

  it('defaults legacy general coupons to all and ignores stale product selections', () => {
    const loaded = processCouponLoadData({
      discountLimitPrice: 0,
      discountPrice: 100,
      productScope: 1,
      productScopeValues: [11, 12],
      usePrice: 0,
    });
    expect(loaded.generalProductScope).toBe(1);
    expect(loaded.productSpuIds).toEqual([]);
    expect(
      processCouponSubmitData({ ...loaded, productSpuIds: [41] }),
    ).toMatchObject({
      generalProductScope: 1,
      productScopeValues: [],
    });
  });

  it('derives persisted values from the active selector only', () => {
    const values = {
      productCategoryIds: 3,
      productSpuIds: [1, 2],
    };

    expect(
      getProductScopeValues({
        ...values,
        productScope: PromotionProductScopeEnum.ALL.scope,
      }),
    ).toEqual([]);
    expect(
      getProductScopeValues({
        ...values,
        productScope: PromotionProductScopeEnum.SPU.scope,
      }),
    ).toEqual([1, 2]);
    expect(
      getProductScopeValues({
        ...values,
        productScope: PromotionProductScopeEnum.CATEGORY.scope,
      }),
    ).toEqual([3]);
  });

  it('expands category scope to the single-select field', () => {
    expect(
      expandProductScopeValues({
        productScope: PromotionProductScopeEnum.CATEGORY.scope,
        productScopeValues: [3],
      }),
    ).toMatchObject({
      productCategoryIds: 3,
      productSpuIds: [],
    });
    expect(
      expandProductScopeValues({
        productScope: PromotionProductScopeEnum.SPU.scope,
        productScopeValues: [1, 2],
      }),
    ).toMatchObject({
      productCategoryIds: undefined,
      productSpuIds: [1, 2],
    });
  });

  it.each([
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ])(
    'round-trips original-price-only %s and coupon stacking %s',
    (originalOnly, canStack) => {
      const template = {
        canStack,
        discountLimitPrice: 0,
        discountPrice: 100,
        stackWithPromotion: !originalOnly,
        usePrice: 0,
      };
      const values = processCouponLoadData(template);
      expect(values.stackingOptions).toEqual([
        ...(originalOnly ? ['originalPriceOnly'] : []),
        ...(canStack ? ['canStack'] : []),
      ]);
      const payload = processCouponSubmitData(values);
      expect(payload).toMatchObject({
        canStack,
        stackLimit: canStack ? 3 : 1,
        stackWithPromotion: !originalOnly,
      });
      expect(payload).not.toHaveProperty('stackingOptions');
    },
  );

  it('ignores legacy original-price restrictions on exchange coupons', () => {
    const values = processCouponLoadData({
      canStack: true,
      couponType: 2,
      discountLimitPrice: 0,
      discountPrice: 0,
      stackWithPromotion: false,
      usePrice: 0,
    });
    expect(values.stackingOptions).toEqual(['canStack']);
    expect(processCouponSubmitData(values)).toMatchObject({
      canStack: true,
      stackWithPromotion: true,
    });
  });

  it('excludes percentage coupons from multi-coupon stacking', () => {
    expect(
      processCouponSubmitData({
        discountType: 2,
        stackingOptions: ['originalPriceOnly', 'canStack'],
      }),
    ).toMatchObject({ canStack: false, stackWithPromotion: false });
  });

  it('does not use field-writing dependency triggers for scope switching', () => {
    const scopeFieldNames = new Set([
      'productCategoryIds',
      'productScopeValues',
      'productSpuIds',
    ]);
    const scopeSchemas = useFormSchema().filter(({ fieldName }) =>
      scopeFieldNames.has(fieldName),
    );

    expect(scopeSchemas.map(({ fieldName }) => fieldName)).toEqual([
      'productSpuIds',
      'productCategoryIds',
    ]);
    expect(
      scopeSchemas.every(
        ({ dependencies }) =>
          !dependencies || !Reflect.has(dependencies, 'trigger'),
      ),
    ).toBe(true);
  });
});
