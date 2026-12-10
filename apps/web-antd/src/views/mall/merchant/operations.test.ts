import type { Slots } from 'vue';

import { createApp, h, nextTick } from 'vue';

import { expect, it, vi } from 'vitest';

import Operations from './operations.vue';

const get = vi.hoisted(() => vi.fn());
vi.mock('#/api/request', () => ({ merchantRequestClient: { get } }));
vi.mock('@vben/common-ui', () => ({
  Page: (_: unknown, { slots }: { slots: Slots }) =>
    h('main', slots.default?.()),
}));

it('retries a failed page and keeps the latest order search visible', async () => {
  const host = document.createElement('div');
  document.body.append(host);
  get.mockRejectedValueOnce(new Error('测试失败'));
  const app = createApp(Operations, { ordersOnly: true });
  try {
    app.mount(host);
    await vi.waitFor(() => expect(host.textContent).toContain('数据加载失败'));
    let finishOld!: (result: unknown) => void;
    get.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishOld = resolve;
        }),
    );
    const button = [...host.querySelectorAll('button')].find(
      (el) => el.textContent?.replaceAll(/\s/g, '') === '重试',
    );
    button!.click();
    await vi.waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    get.mockResolvedValueOnce({
      list: [{ id: 2, no: 'NEW', status: 20, deliveryTime: 1_796_819_110_000 }],
      total: 1,
    });
    const input = host.querySelector<HTMLInputElement>(
      'input[placeholder="请输入履约单号"]',
    )!;
    input.value = ' NEW ';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await nextTick();
    host
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await vi.waitFor(() => expect(host.textContent).toContain('已发货'));
    expect(get).toHaveBeenLastCalledWith('/trade/merchant/order/page', {
      params: {
        pageNo: 1,
        pageSize: 10,
        no: 'NEW',
        status: undefined,
        createTime: undefined,
      },
    });
    finishOld({ list: [{ id: 1, no: 'OLD', status: 10 }], total: 1 });
    await nextTick();
    expect(host.textContent).not.toContain('OLD');
    expect(host.textContent).not.toContain('1796819110000');
  } finally {
    app.unmount();
    host.remove();
  }
});
