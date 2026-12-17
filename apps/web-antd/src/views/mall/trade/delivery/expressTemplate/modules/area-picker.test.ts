import { createApp, h, nextTick } from 'vue';

import { expect, it, vi } from 'vitest';

import AreaPicker from './area-picker.vue';

it('selects available regions, excludes 港澳台, and saves a district exception', async () => {
  const change = vi.fn();
  const root = document.createElement('div');
  document.body.append(root);
  const app = createApp({
    render: () =>
      h(AreaPicker, {
        areas: [
          {
            id: 530_000,
            name: '云南省',
            children: [
              { id: 530_102, name: '五华区' },
              { id: 530_103, name: '盘龙区' },
            ],
          },
          { id: 810_000, name: '香港特别行政区' },
          { id: 540_000, name: '西藏自治区' },
        ],
        occupied: [540_000],
        value: [],
        onChange: change,
      }),
  });
  const checkbox = (label: string) =>
    [...document.querySelectorAll('label')]
      .find((element) => element.textContent?.trim() === label)!
      .querySelector('input')!;
  try {
    app.mount(root);
    root.querySelector('button')!.click();
    await nextTick();
    expect(checkbox('西藏自治区').disabled).toBe(true);
    checkbox('全选').click();
    await nextTick();
    expect(checkbox('香港特别行政区').checked).toBe(true);
    checkbox('港澳台').click();
    await nextTick();
    document
      .querySelector<HTMLButtonElement>('[aria-label="展开云南省"]')!
      .click();
    await nextTick();
    document.querySelector<HTMLElement>('.ant-tree-checkbox')!.click();
    await nextTick();
    expect(change).not.toHaveBeenCalled();
    document
      .querySelector<HTMLButtonElement>('.ant-modal-footer .ant-btn-primary')!
      .click();
    expect(change).toHaveBeenCalledWith([530_103]);
  } finally {
    app.unmount();
    root.remove();
  }
});
