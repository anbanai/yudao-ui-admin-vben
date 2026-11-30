import { createApp, defineComponent, h, nextTick, reactive } from 'vue';

import { expect, it, vi } from 'vitest';

import ArticleForm from './form.vue';

const api = vi.hoisted(() => ({
  createArticle: vi.fn(),
  getArticle: vi.fn(),
  updateArticle: vi.fn(),
}));

let currentId: number | undefined;
let modal: {
  onConfirm: () => Promise<void>;
  onOpenChange: (open: boolean) => Promise<void>;
};
const values = reactive<{ spuId?: number }>({});

vi.mock('#/api/mall/promotion/article', () => api);
vi.mock('../data', () => ({ useFormSchema: () => [] }));
vi.mock('#/locales', () => ({ $t: (key: string) => key }));
vi.mock('ant-design-vue', () => ({ message: { success: vi.fn() } }));
vi.mock('@vben/common-ui', () => ({
  useVbenModal: (config: typeof modal) => {
    modal = config;
    return [
      defineComponent({
        setup:
          (_, { slots }) =>
          () =>
            slots.default?.(),
      }),
      {
        getData: () => ({ id: currentId }),
        close: vi.fn(),
        lock: vi.fn(),
        unlock: vi.fn(),
      },
    ];
  },
}));
vi.mock('#/adapter/form', () => ({
  useVbenForm: () => [
    defineComponent({
      setup:
        (_, { slots }) =>
        () =>
          slots.spuId?.({
            modelValue: values.spuId,
            componentField: {
              modelValue: values.spuId,
              onChange: (value: number) => {
                values.spuId = value;
              },
              'onUpdate:modelValue': (id: number) => {
                values.spuId = id;
              },
            },
          }),
    }),
    {
      validate: () => ({ valid: true }),
      getValues: () => ({ ...values }),
      setValues: (data: typeof values) => Object.assign(values, data),
      setFieldValue: (_: string, id: number) => {
        values.spuId = id;
      },
      reset: () => {
        delete values.spuId;
      },
    },
  ],
}));
vi.mock('#/views/mall/product/spu/components', () => ({
  SpuShowcase: defineComponent({
    props: { modelValue: Number },
    emits: ['change', 'update:modelValue'],
    setup:
      (props, { emit }) =>
      () =>
        h(
          'button',
          {
            onClick: () => {
              emit('update:modelValue', 37);
              emit('change', { id: 37 });
            },
          },
          String(props.modelValue ?? ''),
        ),
  }),
}));

it('saves an unlinked article and binds only the selected product ID on edit', async () => {
  const host = document.createElement('div');
  const app = createApp(ArticleForm);
  app.mount(host);
  try {
    await modal.onOpenChange(true);
    await modal.onConfirm();
    expect(api.createArticle).toHaveBeenCalledWith({ id: undefined });
    currentId = 7;
    api.getArticle.mockResolvedValue({ id: 7, spuId: 22 });
    await modal.onOpenChange(true);
    await nextTick();
    const button = host.querySelector('button')!;
    expect(button.textContent).toBe('22');
    button.click();
    await modal.onConfirm();
    expect(api.updateArticle).toHaveBeenCalledWith({ id: 7, spuId: 37 });
  } finally {
    app.unmount();
  }
});
