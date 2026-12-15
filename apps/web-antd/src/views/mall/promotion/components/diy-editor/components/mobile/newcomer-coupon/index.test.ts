import type { Component } from 'vue';

import { createApp, nextTick, ref } from 'vue';

import { describe, expect, it, vi } from 'vitest';

import CouponCard from '../coupon-card/index.vue';
import Artwork from './artwork.vue';
import NewcomerCoupon from './index.vue';

vi.mock('#/api/mall/promotion/coupon/couponTemplate', () => {
  const templates = [
    {
      id: 1,
      name: '新人券模板名称',
      newcomerOnly: true,
      status: 0,
      takeType: 3,
    },
    {
      id: 2,
      name: '普通券模板名称',
      newcomerOnly: false,
      status: 0,
      takeType: 1,
    },
  ];
  return {
    getCouponTemplate: async () => templates[0],
    getCouponTemplateList: async (ids: number[]) =>
      templates.filter((template) => ids.includes(template.id)),
  };
});

describe('首页优惠券装修预览', () => {
  function mountPreview(component: Component, props?: Record<string, unknown>) {
    const host = document.createElement('div');
    const app = createApp(component, props);
    app.mount(host);
    return { app, host };
  }

  const previews: Array<[Component, Record<string, unknown>, string, boolean]> =
    [
      [
        NewcomerCoupon,
        {
          templateId: 1,
          title: '旧标题',
          buttonText: '旧按钮',
          style: { bgType: 'img', bgImg: 'art.jpg' },
        },
        'art.jpg',
        true,
      ],
      [
        CouponCard,
        {
          couponIds: [2],
          columns: 2,
          space: 0,
          bgImg: 'legacy-art.jpg',
          couponImages: { 2: 'ordinary-art.jpg' },
          button: { color: '#444', bgColor: '' },
        },
        'ordinary-art.jpg',
        false,
      ],
      [
        CouponCard,
        {
          couponIds: [1],
          columns: 1,
          space: 0,
          couponImages: { 1: 'newcomer-art.jpg' },
        },
        'newcomer-art.jpg',
        true,
      ],
    ];
  it.each(previews)(
    '按发放规则展示券面和操作',
    async (component, property, expectedImage, newcomer) => {
      const { app, host } = mountPreview(component, { property });
      try {
        await vi.waitFor(() =>
          expect(host.querySelector('img')?.getAttribute('src')).toBe(
            expectedImage,
          ),
        );
        expect(host.textContent?.trim()).toBe('');
        host.querySelector('img')!.dispatchEvent(new Event('load'));
        await nextTick();
        expect(host.textContent?.trim()).toBe(
          component === NewcomerCoupon ? '注册即送，无需领取' : '立即领取',
        );
        expect(host.querySelector('span')?.classList.contains('newcomer')).toBe(
          newcomer && component !== NewcomerCoupon,
        );
        expect(host.querySelector('span')?.classList.contains('vertical')).toBe(
          property.columns === 2,
        );
      } finally {
        app.unmount();
      }
    },
  );

  it('does not show a claim button without complete coupon artwork', () => {
    const { app, host } = mountPreview(Artwork, { image: '' });
    try {
      expect(host.querySelector('img')).toBeNull();
      expect(host.querySelector('span')).toBeNull();
    } finally {
      app.unmount();
    }
  });

  it('does not use a shared background for a missing per-template image', async () => {
    const { app, host } = mountPreview(CouponCard, {
      property: {
        couponIds: [2],
        columns: 1,
        space: 0,
        style: { bgType: 'color' },
        bgImg: 'legacy-background.jpg',
        button: { color: '#444', bgColor: '' },
      },
    });
    try {
      await vi.waitFor(() =>
        expect(host.querySelector('.flex-row')).toBeTruthy(),
      );
      expect(host.querySelector('img')).toBeNull();
      expect(host.querySelector('span')).toBeNull();
    } finally {
      app.unmount();
    }
  });
  it('hides failed artwork until a replacement image loads', async () => {
    const image = ref('broken.jpg');
    const { app, host } = mountPreview({
      components: { Artwork },
      setup: () => ({ image }),
      template: '<Artwork :image="image" />',
    });
    try {
      host.querySelector('img')!.dispatchEvent(new Event('error'));
      await nextTick();
      expect(host.querySelector('img, span')).toBeNull();
      image.value = 'replacement.jpg';
      await nextTick();
      host.querySelector('img')!.dispatchEvent(new Event('load'));
      await nextTick();
      expect(host.textContent?.trim()).toMatch(/立即领取|注册即送，无需领取/);
    } finally {
      app.unmount();
    }
  });
});
