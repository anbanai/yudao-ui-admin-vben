import { createApp, defineComponent, h } from 'vue';

import { expect, it, vi } from 'vitest';

import Profile from './profile.vue';

const { getProfile } = vi.hoisted(() => ({ getProfile: vi.fn() }));
vi.mock('@vben/common-ui', () => ({
  Page: defineComponent(
    (_, { slots }) =>
      () =>
        h('main', slots.default?.()),
  ),
}));
vi.mock('vue-router', () => ({
  useRouter: () => ({ resolve: () => ({ matched: [] }) }),
}));
vi.mock('#/api/merchant/workbench', () => ({
  getMerchantShopProfile: getProfile,
}));

it('查询失败可重试，对空的 Logo 和简介标明未设置', async () => {
  getProfile
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ storeName: '测试商家' });
  const host = document.createElement('div');
  const app = createApp(Profile);
  app.component(
    'RouterLink',
    defineComponent(() => () => h('a')),
  );
  try {
    app.mount(host);
    await vi.waitFor(() => expect(host.querySelector('button')).not.toBeNull());
    host.querySelector('button')!.click();
    await vi.waitFor(() => expect(host.textContent).toContain('测试商家'));
    expect(host.textContent).toContain('店铺 Logo');
    expect(host.textContent?.match(/未设置/g)).toHaveLength(2);
  } finally {
    app.unmount();
  }
});
