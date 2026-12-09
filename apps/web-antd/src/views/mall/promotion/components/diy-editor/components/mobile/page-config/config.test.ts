import { describe, expect, it } from 'vitest';

import { DEFAULT_MEMBER_CENTER, normalizeMemberCenter } from './config';

describe('member center page settings', () => {
  it('provides defaults when loading legacy DIY page properties', () => {
    const result = normalizeMemberCenter();

    expect(result.shortcuts.map(({ key }) => key)).toContain('coupon');
    expect(
      result.shortcuts.filter(({ section }) => section === 'member'),
    ).toHaveLength(4);
    expect(
      result.shortcuts.filter(({ section }) => section === 'order'),
    ).toHaveLength(5);
    expect(result.shortcuts.every(({ icon }) => icon === '')).toBe(true);
    expect(result).not.toHaveProperty('profileBackground');
    expect(result).not.toHaveProperty('registerBanner');
  });

  it('preserves saved order, visibility, paths, and uploaded icon URLs', () => {
    const result = normalizeMemberCenter({
      ...DEFAULT_MEMBER_CENTER,
      shortcuts: [
        {
          ...DEFAULT_MEMBER_CENTER.shortcuts[2]!,
          title: '茶券',
          visible: false,
          path: '/pages/coupon/list?type=unused',
          icon: 'https://cdn.example.com/coupon.png',
        },
        DEFAULT_MEMBER_CENTER.shortcuts[0]!,
      ],
    });

    expect(result.shortcuts.map(({ key }) => key)).toEqual([
      'coupon',
      'points',
    ]);
    expect(result.shortcuts[0]).toMatchObject({
      title: '茶券',
      visible: false,
      path: '/pages/coupon/list?type=unused',
      icon: 'https://cdn.example.com/coupon.png',
    });
  });

  it('drops legacy member background images when loading saved settings', () => {
    const result = normalizeMemberCenter({
      profileBackground: 'https://cdn.example.com/profile.png',
      registerBanner: 'https://cdn.example.com/banner.png',
    });

    expect(result).not.toHaveProperty('profileBackground');
    expect(result).not.toHaveProperty('registerBanner');
  });
});
