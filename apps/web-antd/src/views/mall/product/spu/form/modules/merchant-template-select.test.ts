import { createApp, defineComponent, h, nextTick, ref } from 'vue';

import { afterEach, expect, it, vi } from 'vitest';

import { getSimpleTemplateList } from '#/api/mall/trade/delivery/expressTemplate';

import MerchantTemplateSelect from './merchant-template-select.vue';

vi.mock('#/api/mall/trade/delivery/expressTemplate', () => ({
  getSimpleTemplateList: vi.fn(),
}));
vi.mock('ant-design-vue', () => ({
  Button: 'button',
  Select: defineComponent({
    props: ['options', 'disabled'],
    emits: ['update:value'],
    setup(props, { emit }) {
      return () =>
        h(
          'select',
          {
            disabled: props.disabled,
            onChange: (event: Event) =>
              emit(
                'update:value',
                Number((event.target as HTMLSelectElement).value),
              ),
          },
          props.options.map((item: { label: string; value: number }) =>
            h('option', { value: item.value }, item.label),
          ),
        );
    },
  }),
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
    .mockResolvedValueOnce([row]);
  const owner = ref<string>();
  const change = vi.fn();
  const host = document.createElement('div');
  app = createApp(() =>
    h(MerchantTemplateSelect, {
      merchantId: owner.value,
      'onUpdate:value': change,
    }),
  );
  app.mount(host);
  expect(getSimpleTemplateList).not.toHaveBeenCalled();
  expect(host.querySelector('select')!.disabled).toBe(true);
  owner.value = '101';
  await nextTick();
  owner.value = '202';
  await vi.waitFor(() => expect(host.textContent).toContain('江浙 · 杭州'));
  finish([{ ...row, name: '上次选择的商家' }]);
  await nextTick();
  expect(host.textContent).not.toContain('上次选择');
  expect(getSimpleTemplateList).toHaveBeenNthCalledWith(1, '101');
  expect(getSimpleTemplateList).toHaveBeenNthCalledWith(2, '202');
  host.querySelector('select')!.value = '10';
  host.querySelector('select')!.dispatchEvent(new Event('change'));
  expect(change).toHaveBeenCalledWith(10);
});
