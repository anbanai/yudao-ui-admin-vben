import { describe, expect, it } from 'vitest';

import { getOrderRemarkItems } from './remark-display';

describe('getOrderRemarkItems', () => {
  it('returns both labeled remarks and preserves their original content', () => {
    expect(
      getOrderRemarkItems({
        remark: '请尽快发货',
        userRemark: '工作日配送',
      }),
    ).toEqual([
      { key: 'merchant', label: '商家备注', content: '请尽快发货' },
      { key: 'user', label: '用户备注', content: '工作日配送' },
    ]);
  });

  it('returns only the non-empty remark', () => {
    expect(
      getOrderRemarkItems({ remark: '仅商家备注', userRemark: '  ' }),
    ).toEqual([{ key: 'merchant', label: '商家备注', content: '仅商家备注' }]);
    expect(
      getOrderRemarkItems({ remark: '', userRemark: '仅用户备注' }),
    ).toEqual([{ key: 'user', label: '用户备注', content: '仅用户备注' }]);
  });

  it('returns no items when both remarks are empty or whitespace', () => {
    expect(
      getOrderRemarkItems({ remark: undefined, userRemark: ' \n ' }),
    ).toEqual([]);
  });

  it('includes buyer remarks from each merchant fulfillment order', () => {
    expect(
      getOrderRemarkItems({
        subOrders: [
          {
            id: 101,
            merchantId: 1,
            merchantName: '商家甲',
            buyerRemark: '工作日送达',
          },
          {
            id: 102,
            merchantId: 2,
            merchantName: '商家乙',
            buyerRemark: '请联系收件人',
          },
        ],
      }),
    ).toEqual([
      { key: 'sub-101', label: '买家留言（商家甲）', content: '工作日送达' },
      { key: 'sub-102', label: '买家留言（商家乙）', content: '请联系收件人' },
    ]);
  });

  it('keeps the whole-order note and omits blank merchant messages', () => {
    expect(
      getOrderRemarkItems({
        userRemark: '原订单留言',
        subOrders: [
          { id: 101, merchantName: '甲', buyerRemark: '   ' },
          { id: 102, merchantId: 8, buyerRemark: '周一收货' },
        ],
      }),
    ).toEqual([
      { key: 'user', label: '用户备注', content: '原订单留言' },
      { key: 'sub-102', label: '买家留言（商家 #8）', content: '周一收货' },
    ]);
  });
});
