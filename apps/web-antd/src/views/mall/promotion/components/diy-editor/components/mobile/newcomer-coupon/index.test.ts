import { createApp } from 'vue';

import { describe, expect, it, vi } from 'vitest';

import CouponCard from '../coupon-card/index.vue';
import NewcomerCoupon from './index.vue';

vi.mock('#/api/mall/promotion/coupon/couponTemplate', () => {
  const template = {
    id: 1,
    name: '模板名称',
    newcomerOnly: true,
    status: 0,
    takeType: 1,
  };
  return {
    getCouponTemplate: async () => template,
    getCouponTemplateList: async () => [template],
  };
});

describe('新人券装修预览', () => {
  it.each([
    [
      NewcomerCoupon,
      {
        templateId: 1,
        title: '旧标题',
        buttonText: '旧按钮',
        style: { bgType: 'img', bgImg: 'art.jpg' },
      },
    ],
    [
      CouponCard,
      {
        couponIds: [1],
        columns: 1,
        space: 0,
        bgImg: 'art.jpg',
        button: { color: '#444', bgColor: '' },
      },
    ],
  ] as const)('只显示原图和领取按钮', async (component, property) => {
    const host = document.createElement('div');
    const app = createApp(component, { property });
    try {
      app.mount(host);
      await vi.waitFor(() => expect(host.textContent?.trim()).toBe('立即领取'));
      expect(host.querySelector('img')?.getAttribute('src')).toBe('art.jpg');
    } finally {
      app.unmount();
    }
  });
});
