import { createApp, nextTick } from 'vue';

import { ApiComponent } from '@vben/common-ui';

import { Select } from 'ant-design-vue';
import { describe, expect, it, vi } from 'vitest';

import { getSimpleDeliveryExpressList } from '#/api/mall/trade/delivery/express';
import { getOrderFilterOptions } from '#/api/mall/trade/order';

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

vi.mock('#/api/mall/trade/order', () => ({
  getOrderFilterOptions: vi
    .fn()
    .mockResolvedValue({ merchants: [], shippingCards: [] }),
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
      merchantId: '履约商家',
      shippingCardId: '发货档案',
      receiverMobile: '收件人手机号',
      logisticsNo: '物流单号',
      userMobile: '会员手机号',
    });
  });

  it('uses selectable merchant and shipping-card filters', () => {
    const fields = useGridFormSchema();
    expect(
      fields.find((field) => field.fieldName === 'merchantId'),
    ).toMatchObject({
      component: 'ApiSelect',
      label: '履约商家',
    });
    expect(
      fields.find((field) => field.fieldName === 'shippingCardId'),
    ).toMatchObject({
      component: 'ApiSelect',
      label: '发货档案',
    });
  });

  it('loads named options, clears the card on merchant changes, and scopes card choices', async () => {
    const fields = useGridFormSchema();
    const merchant = fields.find((field) => field.fieldName === 'merchantId')!;
    const setFieldValue = vi.fn();
    const props = merchant.componentProps;
    const merchantResolve = merchant.dependencies!.resolve!;
    const merchantState = await merchantResolve({
      actions: { setFieldValue },
      values: {},
    } as unknown as Parameters<typeof merchantResolve>[0]);
    expect(props).toMatchObject({
      api: getOrderFilterOptions,
      resultField: 'merchants',
      labelField: 'name',
      valueField: 'id',
      showSearch: true,
      optionFilterProp: 'label',
      allowClear: true,
    });
    merchantState?.componentProps?.onChange(3);
    expect(setFieldValue).toHaveBeenCalledWith('shippingCardId', undefined);
    const card = fields.find((field) => field.fieldName === 'shippingCardId')!;
    const cardProps = card.componentProps as Record<string, any>;
    expect(cardProps.api).toBe(getOrderFilterOptions);
    expect(cardProps.resultField).toBe('shippingCards');
    expect(
      cardProps.labelFn({ id: 12, name: '西仓卡', merchantName: '茶行' }),
    ).toBe('茶行 - 西仓卡 (#12)');
    expect(
      cardProps.labelFn({
        id: 13,
        merchantName: '茶行',
        name: '旧仓',
        senderCity: '乐山市',
        historical: true,
      }),
    ).toBe('茶行 - 旧仓（乐山市） (#13) · 历史档案');
    const resolve = card.dependencies!.resolve!;
    const state = await resolve({
      values: { merchantId: 3 },
    } as unknown as Parameters<typeof resolve>[0]);
    expect(state).toMatchObject({
      componentProps: { params: { merchantId: 3 } },
    });
    const cleared = await resolve({ values: {} } as unknown as Parameters<
      typeof resolve
    >[0]);
    expect(cleared).toMatchObject({
      componentProps: { params: { merchantId: undefined } },
    });
  });

  it('refreshes configured profiles when the same dropdown opens again', async () => {
    const field = useGridFormSchema().find(
      (item) => item.fieldName === 'shippingCardId',
    )!;
    const host = document.createElement('div');
    document.body.append(host);
    const app = createApp(ApiComponent, {
      component: Select,
      modelPropName: 'value',
      ...field.componentProps,
      params: { merchantId: 3 },
    });
    const toggle = () =>
      host
        .querySelector('.ant-select-selector')!
        .dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    const card = { id: 12, merchantId: 3, merchantName: '茶行', name: '西仓' };
    const api = vi.mocked(getOrderFilterOptions);
    api.mockResolvedValueOnce({ merchants: [], shippingCards: [card] });
    try {
      app.mount(host);
      toggle();
      await vi.waitFor(() =>
        expect(document.body.textContent).toContain('西仓'),
      );
      toggle();
      await nextTick();
      api.mockResolvedValueOnce({
        merchants: [],
        shippingCards: [card, { ...card, id: 13, name: '新仓' }],
      });
      toggle();
      await vi.waitFor(() =>
        expect(document.body.textContent).toContain('新仓'),
      );
    } finally {
      app.unmount();
      host.remove();
    }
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
