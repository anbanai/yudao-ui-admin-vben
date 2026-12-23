import type { MallAfterSaleApi } from '#/api/mall/trade/afterSale';

import { createApp, h, nextTick, ref } from 'vue';

import { afterEach, describe, expect, it, vi } from 'vitest';

import OriginalOrder from './original-order.vue';

const get = vi.hoisted(() => vi.fn());
vi.mock('#/api/request', () => ({ requestClient: { get } }));
vi.mock('#/components/dict-tag', () => ({
  DictTag: ({ value }: { value: number }) => h('span', `字典-${value}`),
}));

const parcel = {
  carrier: '顺丰速运',
  deliveryTime: '2026-12-16 10:00',
  maskedWaybillNo: '****5678',
  status: 20,
};

function mount(sale: MallAfterSaleApi.AfterSale) {
  const current = ref(sale);
  const host = document.createElement('div');
  const app = createApp(() => h(OriginalOrder, { afterSale: current.value }));
  app.mount(host);
  return { app, current, host };
}

afterEach(() => get.mockReset());

describe('售后原始订单', () => {
  it('展示原单实付与累计已退，独立刷新售后商品的发货物流', async () => {
    get.mockResolvedValueOnce({
      ...parcel,
      trackStatus: '派送中',
      trackTime: '2026-12-17 09:10',
    });
    const order = {
      no: 'E001',
      status: 10,
      payStatus: true,
      payChannelName: '微信小程序支付',
      payPrice: 89_800,
      refundPrice: 0,
      deliveryType: 1,
      shipment: parcel,
      receiverMobile: '13800000000',
      remark: '内部信息',
      receiverName: '测试收件人',
      receiverAreaName: '四川省 成都市 双流区',
      receiverDetailAddress: '天府大道 1 号',
      logisticsNo: 'SF12345678',
      payOrderId: 987_654,
    };
    const { app, host } = mount({
      id: 7,
      order,
      logisticsNo: '退货单号',
      refundPrice: 200,
    });
    try {
      await vi.waitFor(() => expect(host.textContent).toContain('派送中'));
      expect(get).toHaveBeenCalledWith('/trade/after-sale/7/order-shipment');
      for (const text of [
        'E001',
        '字典-10',
        '已发货',
        '微信小程序支付',
        '¥898.00',
        '¥0.00',
        '顺丰速运',
        '收货人',
        '测试收件人',
        '联系电话',
        '13800000000',
        '收货地址',
        '四川省 成都市 双流区 天府大道 1 号',
        '物流单号',
        '****5678',
        '2026-12-17 09:10',
      ]) {
        expect(host.textContent).toContain(text);
      }
      expect(host.textContent).not.toMatch(
        /退货单号|内部信息|SF12345678|987654/,
      );
      get.mockRejectedValueOnce(new Error('私密报错'));
      host.querySelector('button')!.click();
      await vi.waitFor(() =>
        expect(host.textContent).toContain('物流查询失败'),
      );
      expect(host.textContent).not.toContain('私密报错');
      expect(host.textContent).toContain('****5678');
    } finally {
      app.unmount();
    }
  });

  it('切换售后单后不会显示上一包裹迟到的物流结果', async () => {
    let resolveOld!: (value: MallAfterSaleApi.OrderShipment) => void;
    get.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveOld = resolve;
      }),
    );
    const { app, current, host } = mount({
      id: 7,
      order: { deliveryType: 1, shipment: parcel },
    });
    try {
      expect(get).toHaveBeenCalledTimes(1);
      current.value = {
        id: 8,
        order: { deliveryType: 1, shipment: { status: 10 } },
      };
      await nextTick();
      resolveOld({ ...parcel, trackStatus: '已签收' });
      await Promise.resolve();
      await nextTick();
      expect(host.textContent).toContain('待发货');
      expect(host.textContent).not.toMatch(/已签收|5678|顺丰速运/);
    } finally {
      app.unmount();
    }
  });

  it('未发货、无需快递、自提和缺失订单均不发起轨迹查询', async () => {
    const { app, current, host } = mount({
      id: 8,
      order: {
        payStatus: false,
        payPrice: 500,
        deliveryType: 1,
        shipment: { status: 10 },
      },
    });
    try {
      expect(host.textContent).toContain('待发货');
      expect(host.textContent).not.toContain('¥5.00');
      current.value = {
        id: 9,
        order: { deliveryType: 1, shipment: { noExpress: true } },
      };
      await nextTick();
      expect(host.textContent).toContain('无需快递');
      current.value = {
        id: 10,
        order: { deliveryType: 2, shipment: { status: 10 } },
      };
      await nextTick();
      expect(host.textContent).toContain('待自提');
      expect(host.textContent).not.toContain('发货时间');
      current.value = { orderNo: 'E009' };
      await nextTick();
      expect(host.textContent).toContain('E009');
      expect(host.textContent).toContain('暂无订单信息');
      expect(host.textContent).toContain('收货人-联系电话-收货地址-');
      expect(get).not.toHaveBeenCalled();
    } finally {
      app.unmount();
    }
  });
});
