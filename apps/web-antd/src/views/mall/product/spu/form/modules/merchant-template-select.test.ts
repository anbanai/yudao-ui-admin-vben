import { createApp, h, nextTick, ref } from 'vue';

import { afterEach, expect, it, vi } from 'vitest';

import {
  getDeliveryExpressTemplate,
  getSimpleTemplateList,
} from '#/api/mall/trade/delivery/expressTemplate';

import MerchantTemplateSelect from './merchant-template-select.vue';

vi.mock('#/api/mall/trade/delivery/expressTemplate', () => ({
  getSimpleTemplateList: vi.fn(),
  getDeliveryExpressTemplate: vi.fn(),
}));
let app: ReturnType<typeof createApp>;
afterEach(() => {
  app.unmount();
  document.body.replaceChildren();
  vi.resetAllMocks();
});
it('waits for a merchant, ignores a superseded response and shows the matching origin city', async () => {
  type Templates = Awaited<ReturnType<typeof getSimpleTemplateList>>;
  const row = {
    id: 10,
    name: '江浙',
    senderCity: '杭州',
    chargeMode: 1,
    sort: 1,
    charges: [],
    frees: [],
  };
  let finish!: (rows: Templates) => void;
  vi.mocked(getSimpleTemplateList)
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    )
    .mockResolvedValue([row]);
  const owner = ref<string>();
  const change = vi.fn();
  const host = document.createElement('div');
  app = createApp(() =>
    h(MerchantTemplateSelect, {
      merchantId: owner.value,
      'onUpdate:value': change,
    }),
  );
  document.body.append(host);
  app.mount(host);
  expect(getSimpleTemplateList).not.toHaveBeenCalled();
  expect(host.querySelector('input')!.disabled).toBe(true);
  owner.value = '101';
  await nextTick();
  owner.value = '202';
  await vi.waitFor(() =>
    expect(host.querySelector('input')!.disabled).toBe(false),
  );
  host
    .querySelector('.ant-select-selector')!
    .dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('江浙 · 杭州发货 · 按件计费'),
  );
  finish([{ ...row, name: '上次选择的商家' }]);
  await nextTick();
  expect(document.body.textContent).not.toContain('上次选择');
  expect(getSimpleTemplateList).toHaveBeenNthCalledWith(1, '101');
  expect(getSimpleTemplateList).toHaveBeenNthCalledWith(2, '202');
  document.querySelector<HTMLElement>('.ant-select-item-option')!.click();
  expect(change).toHaveBeenCalledWith(10);
});

it('shows the saved name and details for an unavailable template alongside replacements', async () => {
  const row = {
    id: 15,
    name: '原运费模板',
    chargeMode: 2,
    senderCity: '杭州',
    sort: 1,
    charges: [],
    frees: [],
  };
  vi.mocked(getSimpleTemplateList).mockResolvedValue([
    { ...row, id: 16, name: '新运费模板' },
  ]);
  vi.mocked(getDeliveryExpressTemplate).mockRejectedValue(
    new Error('forbidden'),
  );
  const host = document.createElement('div');
  app = createApp(() =>
    h(MerchantTemplateSelect, { merchantId: 3, value: 15, savedTemplate: row }),
  );
  document.body.append(host);
  app.mount(host);
  await vi.waitFor(() =>
    expect(host.textContent).toContain('原运费模板 · 杭州发货 · 按重量计费'),
  );
  expect(host.textContent).toContain('当前不可用');
  expect(
    host.querySelector('.ant-select-selection-item')?.textContent,
  ).toContain('原运费模板');
  host
    .querySelector('.ant-select-selector')!
    .dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('新运费模板'),
  );
  expect(
    document.querySelector('.ant-select-item-option-disabled')?.textContent,
  ).toContain('原运费模板');
  expect(getDeliveryExpressTemplate).not.toHaveBeenCalled();
});

it('explains a missing saved template and an empty list', async () => {
  vi.mocked(getSimpleTemplateList).mockResolvedValue([]);
  vi.mocked(getDeliveryExpressTemplate).mockRejectedValue(new Error('missing'));
  const host = document.createElement('div');
  app = createApp(() =>
    h(MerchantTemplateSelect, { merchantId: 3, value: 15 }),
  );
  document.body.append(host);
  app.mount(host);
  await vi.waitFor(() =>
    expect(host.textContent).toContain('原模板信息无法获取'),
  );
  expect(host.textContent).toContain('该商家暂无可选运费模板');
});

it('refreshes on opening so a newly created template can be selected without changing merchant', async () => {
  const original = {
    id: 17,
    name: '原模板',
    chargeMode: 1,
    senderCity: '乐山',
    sort: 0,
    charges: [],
    frees: [],
  };
  const added = { ...original, id: 20, name: '新增模板' };
  vi.mocked(getSimpleTemplateList)
    .mockResolvedValueOnce([original])
    .mockResolvedValue([original, added]);
  const change = vi.fn();
  const host = document.createElement('div');
  app = createApp(() =>
    h(MerchantTemplateSelect, {
      merchantId: 6,
      value: 17,
      'onUpdate:value': change,
    }),
  );
  document.body.append(host);
  app.mount(host);
  await vi.waitFor(() =>
    expect(host.querySelector('input')!.disabled).toBe(false),
  );
  host
    .querySelector('.ant-select-selector')!
    .dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('新增模板'),
  );
  expect(
    host.querySelector('.ant-select-selection-item')?.textContent,
  ).toContain('原模板');
  expect(change).not.toHaveBeenCalled();
  const option = [
    ...document.querySelectorAll<HTMLElement>('.ant-select-item-option'),
  ].find((item) => item.textContent?.includes('新增模板'))!;
  option.click();
  expect(change).toHaveBeenCalledWith(20);
  expect(getSimpleTemplateList).toHaveBeenCalledTimes(2);
});

it('finds the first newly created template when the merchant previously had none', async () => {
  vi.mocked(getSimpleTemplateList)
    .mockResolvedValueOnce([])
    .mockResolvedValue([
      {
        id: 20,
        name: '第一个模板',
        chargeMode: 1,
        senderCity: '乐山',
        sort: 0,
        charges: [],
        frees: [],
      },
    ]);
  const host = document.createElement('div');
  app = createApp(() => h(MerchantTemplateSelect, { merchantId: 6 }));
  document.body.append(host);
  app.mount(host);
  await vi.waitFor(() =>
    expect(host.textContent).toContain('该商家暂无可选运费模板'),
  );
  host
    .querySelector('.ant-select-selector')!
    .dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain('第一个模板'),
  );
  expect(host.querySelector('input')!.disabled).toBe(false);
});
