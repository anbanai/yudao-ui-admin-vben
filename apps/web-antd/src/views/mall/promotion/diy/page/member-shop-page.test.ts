import { describe, expect, it } from 'vitest';

import { createMemberShopPageProperty } from './member-shop-page';

describe('member shop page preset', () => {
  it('creates a DIY page with the reusable member shop component', () => {
    expect(JSON.parse(createMemberShopPageProperty())).toEqual({
      components: [
        expect.objectContaining({
          id: 'MemberShop',
          property: expect.objectContaining({
            title: '会员专享',
            pageSize: 12,
            showMore: true,
          }),
        }),
      ],
    });
  });
});
