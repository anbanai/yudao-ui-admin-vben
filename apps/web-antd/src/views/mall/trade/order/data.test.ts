import { describe, expect, it, vi } from 'vitest';

import { getSimpleDeliveryExpressList } from '#/api/mall/trade/delivery/express';

import { useDeliveryFormSchema, useGridFormSchema } from './data';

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
  it('validates tracking numbers only when delivery uses a carrier', () => {
    const logisticsField = useDeliveryFormSchema().find(
      (field) => field.fieldName === 'logisticsNo',
    );
    const resolve = logisticsField?.dependencies?.resolve;
    if (!resolve) {
      throw new Error('Tracking number validation is missing');
    }

    const expressRules = resolve({ values: { expressType: 'express' } })
      ?.rules;
    expect(expressRules?.safeParse('SF-123456').success).toBe(true);
    expect(expressRules?.safeParse('SF/123456').success).toBe(false);
    expect(expressRules?.safeParse('S'.repeat(65)).success).toBe(false);

    const noShipmentRules = resolve({ values: { expressType: 'none' } })
      ?.rules;
    expect(noShipmentRules?.safeParse('').success).toBe(true);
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
