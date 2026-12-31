import type { MallOrderApi } from '#/api/mall/trade/order';

import { createApp, h, nextTick } from 'vue';

import { afterEach, expect, it, vi } from 'vitest';

import Reshipments from './reshipments.vue';

const api = vi.hoisted(() => ({
  createReshipments: vi.fn(),
  deleteReshipment: vi.fn(),
  updateReshipment: vi.fn(),
}));
const access = vi.hoisted(() => vi.fn());
vi.mock('@vben/access', () => ({
  useAccess: () => ({ hasAccessByCodes: access }),
}));
vi.mock('#/api/mall/trade/order', () => api);
vi.mock('#/utils/operation-feedback', () => ({
  withOperationFeedback: (operation: () => Promise<void>) => operation(),
}));

const order: MallOrderApi.Order = {
  id: 4,
  reshipments: [
    {
      id: 9,
      logisticsId: 5,
      logisticsName: '顺丰',
      logisticsNo: 'SF-1',
      subOrderId: 11,
    },
  ],
  subOrders: [
    {
      canReship: true,
      id: 11,
      logisticsId: 5,
      logisticsNo: 'SF-0',
      merchantName: '甲',
    },
    { canReship: false, id: 12, merchantName: '乙' },
  ],
};

function mount(data = order, editable = true) {
  access.mockImplementation(
    (codes: string[]) => editable && codes.includes('trade:order:update'),
  );
  const host = document.createElement('div');
  document.body.append(host);
  const success = vi.fn();
  const app = createApp(() =>
    h(Reshipments, {
      carriers: [{ id: 5, name: '顺丰' }],
      onSuccess: success,
      order: data,
    }),
  );
  app.mount(host);
  unmount = () => app.unmount();
  return { host, success };
}

let unmount: () => void;
afterEach(() => {
  unmount?.();
  document.body.replaceChildren();
  vi.clearAllMocks();
});

function buttons(label: string) {
  return [...document.querySelectorAll('button')].filter(
    (button) => button.textContent?.replaceAll(/\s/g, '') === label,
  );
}

it('shows one entry per eligible parcel even with no original tracking events', () => {
  const { host } = mount();
  expect(host.textContent).toContain('SF-0');
  expect(host.textContent).toContain('SF-1');
  expect(buttons('添加补寄')).toHaveLength(1);
  expect(buttons('修改')).toHaveLength(1);
});

it('keeps shipment details but hides mutations for read-only operators', () => {
  const { host } = mount(order, false);
  expect(host.textContent).toContain('SF-1');
  expect(host.querySelector('button')).toBeNull();
});

it('edits the selected row and rejects an invalid number before submission', async () => {
  const { success } = mount();
  buttons('修改')[0]!.click();
  await vi.waitFor(() => expect(buttons('确认保存')).toHaveLength(1));
  const input = document.querySelector<HTMLInputElement>(
    'input[maxlength="64"]',
  )!;
  expect(input.value).toBe('SF-1');
  input.value = 'A/B';
  input.dispatchEvent(new Event('input'));
  buttons('确认保存')[0]!.click();
  await nextTick();
  expect(api.updateReshipment).not.toHaveBeenCalled();
  input.value = 'SF-2';
  input.dispatchEvent(new Event('input'));
  buttons('确认保存')[0]!.click();
  await vi.waitFor(() => expect(success).toHaveBeenCalledOnce());
  expect(api.updateReshipment).toHaveBeenCalledExactlyOnceWith({
    id: 9,
    item: { logisticsId: 5, logisticsNo: 'SF-2' },
    orderId: 4,
  });
});

it('supports adding and removing multiple rows on a legacy order', async () => {
  mount({ canReship: true, id: 8, logisticsId: 5, logisticsNo: 'LEGACY' });
  buttons('添加补寄')[0]!.click();
  await vi.waitFor(() => expect(buttons('添加一条')).toHaveLength(1));
  buttons('添加一条')[0]!.click();
  await nextTick();
  expect(document.querySelectorAll('input[maxlength="64"]')).toHaveLength(2);
  buttons('删除')[0]!.click();
  await nextTick();
  expect(document.querySelectorAll('input[maxlength="64"]')).toHaveLength(1);
});

it('requires confirmation before revoking a package', async () => {
  const { success } = mount();
  buttons('撤销')[0]!.click();
  await vi.waitFor(() => expect(buttons('确认撤销')).toHaveLength(1));
  expect(api.deleteReshipment).not.toHaveBeenCalled();
  buttons('确认撤销')[0]!.click();
  await vi.waitFor(() => expect(success).toHaveBeenCalledOnce());
  expect(api.deleteReshipment).toHaveBeenCalledExactlyOnceWith(4, 9);
});

it('submits multiple waybills for the selected original parcel together', async () => {
  const { success } = mount();
  buttons('添加补寄')[0]!.click();
  await vi.waitFor(() => expect(buttons('添加一条')).toHaveLength(1));
  buttons('添加一条')[0]!.click();
  await nextTick();
  const selectors = document.querySelectorAll<HTMLElement>(
    '.ant-select-selector',
  );
  expect(selectors).toHaveLength(2);
  for (const [index, selector] of [...selectors].entries()) {
    selector.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    const option = await vi.waitFor(() => {
      const current = document.querySelectorAll<HTMLElement>(
        '.ant-select-item-option',
      )[index];
      expect(current?.textContent).toContain('顺丰');
      return current!;
    });
    option.click();
    await nextTick();
    await vi.waitFor(() => expect(selector.textContent).toContain('顺丰'));
    const input = document.querySelectorAll<HTMLInputElement>(
      'input[maxlength="64"]',
    )[index]!;
    input.value = ` SF-NEW-${index} `;
    input.dispatchEvent(new Event('input'));
  }
  buttons('确认保存')[0]!.click();
  await vi.waitFor(() => expect(success).toHaveBeenCalledOnce());
  expect(api.createReshipments).toHaveBeenCalledExactlyOnceWith({
    items: [
      { logisticsId: 5, logisticsNo: 'SF-NEW-0' },
      { logisticsId: 5, logisticsNo: 'SF-NEW-1' },
    ],
    orderId: 4,
    subOrderId: 11,
  });
});
