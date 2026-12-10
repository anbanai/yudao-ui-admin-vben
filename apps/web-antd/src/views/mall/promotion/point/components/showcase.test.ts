import { createApp, nextTick } from 'vue';

import { expect, it, vi } from 'vitest';

import Showcase from './showcase.vue';

const { byIds, open } = vi.hoisted(() => ({ byIds: vi.fn(), open: vi.fn() }));
vi.mock('#/api/mall/promotion/point', () => ({
  getPointActivityListByIds: byIds,
}));
vi.mock('./table-select.vue', () => ({
  default: { methods: { open }, template: '<div />' },
}));
vi.mock('@vben/icons', () => ({ IconifyIcon: { template: '<i />' } }));
vi.mock('ant-design-vue', () => ({
  Image: { template: '<img />' },
  Spin: { template: '<span>加载中</span>' },
  Tooltip: { template: '<div><slot /></div>' },
}));

it('opens with the saved selection only after its complete list has loaded', async () => {
  const saved = [{ id: 7 }, { id: 12 }];
  byIds
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(saved);
  const change = vi.fn();
  const host = document.createElement('div');
  const app = createApp(Showcase, { modelValue: [7, 12], onChange: change });
  app.mount(host);
  try {
    expect(host.textContent).toContain('加载中');
    expect(host.querySelector('[title="选择活动"]')).toBeNull();
    await vi.waitFor(() => expect(host.textContent).toContain('点击重试'));
    expect(host.querySelector('[title="选择活动"]')).toBeNull();
    host.querySelector('button')!.click();
    await vi.waitFor(() =>
      expect(host.querySelector('[title="选择活动"]')).toBeTruthy(),
    );
    host.querySelector<HTMLElement>('[title="选择活动"] > div')!.click();
    await nextTick();
    expect(open).toHaveBeenCalledWith(saved);
    expect(byIds).toHaveBeenLastCalledWith([7, 12]);
    expect(change).not.toHaveBeenCalled();
  } finally {
    app.unmount();
  }
});
