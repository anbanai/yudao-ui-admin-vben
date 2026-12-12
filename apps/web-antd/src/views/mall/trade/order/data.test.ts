import { describe, expect, it, vi } from 'vitest';

import { getSimpleDeliveryExpressList } from '#/api/mall/trade/delivery/express';

import {
  refundAmountRule,
  useDeliveryFormSchema,
  useGridFormSchema,
} from './data';

vi.mock('@vben/hooks', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@vben/hooks')>()),
  getDictOptions: () => [],
}));

vi.mock('#/components/area', () => ({
  AreaCascader: {},
}));

vi.mock('#/api/mall/trade/delivery/express', () => ({
  getSimpleDeliveryExpressList: vi.fn().mockResolvedValue([]),
}));

vi.mock('#/api/mall/trade/delivery/pickUpStore', () => ({
  getSimpleDeliveryPickUpStoreList: vi.fn().mockResolvedValue([]),
}));

describe('order refund amount', () => {
  it('accepts an exact seven-cent balance and rejects invalid amounts', () => {
    let remaining = 7;
    const rule = refundAmountRule(() => remaining);
    expect(rule.safeParse(0.07).success).toBe(true);
    for (const invalid of [0, -1, 0.001, 0.08]) {
      expect(rule.safeParse(invalid).success).toBe(false);
    }
    remaining = 1;
    expect(rule.safeParse(0.07).success).toBe(false);
    expect(rule.safeParse(0.01).success).toBe(true);
  });
});

describe('trade order search form', () => {
  it('accepts only an integer member UID', () => {
    const userIdField = useGridFormSchema().find(
      (field) => field.fieldName === 'userId',
    );

    expect(userIdField).toMatchObject({
      component: 'InputNumber',
      label: '用户 UID',
    });
    expect(userIdField?.componentProps).toMatchObject({
      min: 1,
      precision: 0,
    });
  });

  it('separates fulfillment and parent order, member and recipient filters', () => {
    const fields = Object.fromEntries(
      useGridFormSchema().map((field) => [field.fieldName, field.label]),
    );
    expect(fields).toMatchObject({
      no: '订单号',
      subNo: '履约单号',
      merchantName: '履约商家',
      receiverMobile: '收件人手机号',
      logisticsNo: '物流单号',
      userMobile: '会员手机号',
    });
  });

  it('supports filtering by product name', () => {
    const productNameField = useGridFormSchema().find(
      (field) => field.fieldName === 'productName',
    );

    expect(productNameField).toMatchObject({
      component: 'Input',
      label: '商品名称',
    });
    expect(productNameField?.componentProps).toMatchObject({
      placeholder: '请输入商品名称',
    });
  });
});

describe('trade order manual delivery form', () => {
  it('validates tracking numbers only when delivery uses a carrier', async () => {
    const logisticsField = useDeliveryFormSchema().find(
      (field) => field.fieldName === 'logisticsNo',
    );
    const resolve = logisticsField?.dependencies?.resolve;
    if (!resolve) {
      throw new Error('Tracking number validation is missing');
    }

    async function getRules(expressType: string) {
      const state = await resolve!({
        values: { expressType },
      } as unknown as Parameters<NonNullable<typeof resolve>>[0]);
      const rules = state?.rules;
      if (
        !rules ||
        typeof rules !== 'object' ||
        !('safeParse' in rules) ||
        typeof rules.safeParse !== 'function'
      ) {
        throw new Error('Expected tracking number schema');
      }
      return rules;
    }
    const express = await getRules('express');
    expect(express.safeParse('SF-123456').success).toBe(true);
    expect(express.safeParse('SF/123456').success).toBe(false);
    expect(express.safeParse('S'.repeat(65)).success).toBe(false);
    const noCarrier = await getRules('none');
    expect(noCarrier.safeParse('').success).toBe(true);
  });

  it('keeps SF available alongside other carriers for manual delivery', async () => {
    const getExpressList = vi.mocked(getSimpleDeliveryExpressList);
    getExpressList.mockResolvedValue([
      { code: 'SF', id: 1, name: '顺丰速运', logo: '', sort: 1, status: 0 },
      { code: 'YTO', id: 2, name: '圆通速递', logo: '', sort: 2, status: 0 },
    ]);

    const logisticsField = useDeliveryFormSchema().find(
      (field) => field.fieldName === 'logisticsId',
    );
    if (!logisticsField) {
      throw new Error('Logistics company field is missing');
    }
    const componentProps = logisticsField.componentProps as unknown as {
      api: () => Promise<Array<{ code: string; id: number; name: string }>>;
    };
    const loadOptions = componentProps.api;

    await expect(loadOptions()).resolves.toEqual([
      { code: 'SF', id: 1, name: '顺丰速运', logo: '', sort: 1, status: 0 },
      { code: 'YTO', id: 2, name: '圆通速递', logo: '', sort: 2, status: 0 },
    ]);
  });
});
