import { createApp, h, nextTick, ref } from 'vue';

import { afterEach, expect, it, vi } from 'vitest';

import MerchantRemark from './merchant-remark.vue';

const update = vi.hoisted(() => vi.fn());

vi.mock('#/api/mall/trade/order', () => ({
  updateSubOrderMerchantRemark: update,
}));
vi.mock('#/utils/operation-feedback', () => ({
  withOperationFeedback: (operation: () => Promise<void>) => operation(),
}));
vi.mock('#/components/table-action', () => ({
  TableAction: (props: { actions: { label: string; onClick: () => void }[] }) =>
    h(
      'button',
      { onClick: props.actions[0]!.onClick },
      props.actions[0]!.label,
    ),
}));
vi.mock('ant-design-vue', () => ({
  Modal: (
    props: { onOk: () => void },
    { slots }: { slots: { default: () => ReturnType<typeof h>[] } },
  ) =>
    h('div', [
      ...slots.default(),
      h('button', { class: 'save', onClick: props.onOk }),
    ]),
  Textarea: (props: {
    'onUpdate:value': (value: string) => void;
    value: string;
  }) =>
    h('textarea', {
      value: props.value,
      onInput: (event: Event) =>
        props['onUpdate:value']((event.target as HTMLTextAreaElement).value),
    }),
}));

let unmount: () => void;
afterEach(() => {
  unmount?.();
  vi.clearAllMocks();
});

function mountRemark(editable: boolean) {
  const active = ref(editable);
  const success = vi.fn();
  const host = document.createElement('div');
  const app = createApp(() =>
    h(MerchantRemark, {
      orderId: 8,
      subOrder: {
        id: 23,
        no: 'T-23',
        merchantRemark: '礼袋',
        merchantRemarkEditable: active.value,
      },
      onSuccess: success,
    }),
  );
  app.mount(host);
  unmount = () => app.unmount();
  return { active, host, success };
}

it('shows the saved note without edit actions after waybill creation', () => {
  const { host } = mountRemark(false);
  expect(host.textContent).toContain('礼袋');
  expect(host.querySelector('button')).toBeNull();
});

it.each(['  放贺卡  ', '   '])(
  'sends the selected sub-order and trimmed note %j',
  async (value) => {
    const { host, success } = mountRemark(true);
    host.querySelector('button')!.click();
    await nextTick();
    const input = host.querySelector('textarea')!;
    expect(input.value).toBe('礼袋');
    input.value = value;
    input.dispatchEvent(new Event('input'));
    host.querySelector<HTMLButtonElement>('.save')!.click();
    await vi.waitFor(() => expect(success).toHaveBeenCalledOnce());
    expect(update).toHaveBeenCalledExactlyOnceWith({
      id: 8,
      subOrderId: 23,
      merchantRemark: value.trim(),
    });
    expect(host.querySelector('textarea')).toBeNull();
  },
);

it('closes editing when a refreshed order locks the sub-order', async () => {
  const { active, host } = mountRemark(true);
  host.querySelector('button')!.click();
  await nextTick();
  active.value = false;
  await nextTick();
  expect(host.querySelector('textarea')).toBeNull();
  expect(update).not.toHaveBeenCalled();
});
