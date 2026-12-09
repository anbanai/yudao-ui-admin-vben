import { describe, expect, it } from 'vitest';

import { APP_LINK_GROUP_LIST } from './data';

describe('app links', () => {
  it('offers the member shop product listing as a direct destination', () => {
    const mallLinks = APP_LINK_GROUP_LIST.find(
      (group) => group.name === '商城',
    );

    expect(mallLinks?.links).toContainEqual({
      name: '会员商城商品列表',
      path: '/pages/goods/list?memberShop=true',
    });
  });
});
