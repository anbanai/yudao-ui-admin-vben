/* eslint-disable vue/one-component-per-file -- 测试需要同时模拟弹窗、表格和表单控件 */
import { createApp, defineComponent, h, nextTick } from 'vue';

import { globalShareState } from '@vben/common-ui';

import { RadioGroup } from 'ant-design-vue';
import { createPinia, setActivePinia } from 'pinia';
import { expect, it, vi } from 'vitest';

import { initSetupVbenForm } from '#/adapter/form';

import CouponForm from './modules/form.vue';

const fixture = vi.hoisted(() => ({
  rows: [
    { id: 11, name: '春茶' },
    { id: 12, name: '秋茶' },
  ],
  create: vi.fn(),
  load: vi.fn(),
  details: vi.fn(),
  editId: undefined as number | undefined,
  confirm: async () => {},
  open: async (_value: boolean) => {},
}));

vi.mock('#/api/mall/promotion/coupon/couponTemplate', () => ({
  createCouponTemplate: fixture.create,
  getCouponTemplate: fixture.load,
  updateCouponTemplate: vi.fn(),
}));
vi.mock('@vben/icons', async (load) => ({
  ...(await load<typeof import('@vben/icons')>()),
  IconifyIcon: defineComponent({ render: () => h('span') }),
}));
vi.mock('#/api/mall/product/spu', () => ({
  getSpuDetailList: fixture.details,
  getSpuPage: vi.fn(),
}));
vi.mock('#/views/mall/product/spu/components', async () => {
  const { default: SpuShowcase } =
    await import('#/views/mall/product/spu/components/spu-showcase.vue');
  return { SpuShowcase };
});
vi.mock('#/views/mall/product/category/components', () => ({
  ProductCategorySelect: {},
}));
vi.mock('#/locales', () => ({ $t: (key: string) => key }));
vi.mock('@vben/common-ui', async (load) => ({
  ...(await load<typeof import('@vben/common-ui')>()),
  useVbenModal(options: {
    onConfirm: typeof fixture.confirm;
    onOpenChange: typeof fixture.open;
  }) {
    fixture.confirm = options.onConfirm;
    fixture.open = options.onOpenChange;
    return [
      defineComponent({
        setup:
          (_, { slots }) =>
          () =>
            slots.default?.(),
      }),
      {
        getData: () => ({ id: fixture.editId }),
        lock: vi.fn(),
        unlock: vi.fn(),
        close: vi.fn(),
      },
    ];
  },
}));
// Scope fields use the production form engine. Unrelated coupon fields are omitted.
vi.mock('./data', async (load) => {
  const data = await load<typeof import('./data')>();
  return {
    ...data,
    useFormSchema: (...args: Parameters<typeof data.useFormSchema>) =>
      data
        .useFormSchema(...args)
        .filter(
          ({ fieldName }) =>
            fieldName.startsWith('product') ||
            fieldName === 'generalProductScope',
        ),
  };
});
vi.mock('#/adapter/vxe-table', () => ({
  useVbenVxeGrid(options: { gridEvents: { checkboxChange: () => void } }) {
    let checked: typeof fixture.rows = [];
    const grid = {
      getTableData: () => ({ fullData: fixture.rows }),
      getCheckboxRecords: () => checked,
      setCheckboxRow: vi.fn(),
      clearCheckboxRow: () => {
        checked = [];
      },
      clearCheckboxReserve: vi.fn(),
      clearRadioRow: vi.fn(),
      clearRadioReserve: vi.fn(),
    };
    return [
      defineComponent({
        setup: () => () =>
          h('button', {
            id: 'select-products',
            onClick: () => {
              checked = fixture.rows;
              options.gridEvents.checkboxChange();
            },
          }),
      }),
      { grid, query: vi.fn() },
    ];
  },
}));
vi.mock('ant-design-vue', async (load) => ({
  ...(await load<typeof import('ant-design-vue')>()),
  message: { success: vi.fn() },
  Modal: defineComponent({
    props: { open: Boolean },
    emits: ['ok'],
    setup:
      (props, { emit, slots }) =>
      () =>
        props.open &&
        h('div', [
          slots.default?.(),
          h('button', { id: 'confirm-products', onClick: () => emit('ok') }),
        ]),
  }),
}));

it('creates and reopens a scoped coupon from the product picker', async () => {
  const original = globalShareState.getComponents();
  const pinia = createPinia();
  setActivePinia(pinia);
  globalShareState.setComponents({
    Input: defineComponent({ render: () => h('input') }),
    RadioGroup: defineComponent({
      emits: ['update:value', 'change'],
      setup:
        (_, { emit }) =>
        () =>
          h('button', {
            'data-spu-scope': true,
            onClick: () => {
              emit('update:value', 2);
              emit('change', { target: { value: 2 } });
            },
          }),
    }),
  });
  await initSetupVbenForm();
  const host = document.createElement('div');
  document.body.append(host);
  const app = createApp(CouponForm).use(pinia);
  fixture.details.mockResolvedValue(fixture.rows);
  try {
    app.mount(host);
    await fixture.open(true);
    const click = async (selector: string) => {
      const node = host.querySelector<HTMLElement>(selector);
      expect(node).toBeTruthy();
      node!.click();
      await nextTick();
    };
    await click('[data-spu-scope]');
    await vi.waitFor(() =>
      expect(host.querySelector('.border-dashed')).toBeTruthy(),
    );
    await click('.border-dashed');
    await click('#select-products');
    await click('#confirm-products');
    await fixture.confirm();
    expect(fixture.create).toHaveBeenCalledWith(
      expect.objectContaining({
        productScope: 2,
        productScopeValues: [11, 12],
      }),
    );
    const { productScope, productScopeValues } =
      fixture.create.mock.calls[0]![0];
    await fixture.open(false);
    fixture.editId = 7;
    fixture.load.mockResolvedValue({
      id: 7,
      productScope,
      productScopeValues,
      usePrice: 0,
      discountPrice: 100,
      discountLimitPrice: 0,
    });
    await fixture.open(true);
    await vi.waitFor(() =>
      expect(host.querySelectorAll('.group.relative')).toHaveLength(2),
    );
    expect(fixture.details).toHaveBeenLastCalledWith([11, 12]);
  } finally {
    fixture.editId = undefined;
    app.unmount();
    host.remove();
    globalShareState.setComponents(original);
  }
});

it('ignores delayed excluded product details after switching to an inclusion list', async () => {
  const original = globalShareState.getComponents();
  const pinia = createPinia();
  setActivePinia(pinia);
  globalShareState.setComponents({
    Input: defineComponent({ render: () => h('input') }),
    RadioGroup,
  });
  await initSetupVbenForm();
  const host = document.createElement('div');
  document.body.append(host);
  const app = createApp(CouponForm).use(pinia);
  fixture.editId = 9;
  fixture.load.mockResolvedValue({
    id: 9,
    productScope: 1,
    generalProductScope: 3,
    productScopeValues: [11],
    usePrice: 0,
    discountPrice: 100,
    discountLimitPrice: 0,
  });
  let resolveDetails!: (rows: typeof fixture.rows) => void;
  const pending = new Promise<typeof fixture.rows>((resolve) => {
    resolveDetails = resolve;
  });
  fixture.details.mockReturnValue(pending);
  try {
    app.mount(host);
    await fixture.open(true);
    await vi.waitFor(() => expect(fixture.details).toHaveBeenCalledWith([11]));
    const include = [...host.querySelectorAll('label')].find(
      (label) => label.textContent === '指定商品可用',
    );
    expect(include).toBeTruthy();
    include!.querySelector('input')!.click();
    await vi.waitFor(() =>
      expect(
        host.querySelector('.ant-radio-wrapper-checked')?.textContent,
      ).toBe('指定商品可用'),
    );
    resolveDetails(fixture.rows.slice(0, 1));
    await pending;
    await nextTick();
    expect(host.querySelectorAll('.group.relative')).toHaveLength(0);
  } finally {
    fixture.editId = undefined;
    app.unmount();
    host.remove();
    globalShareState.setComponents(original);
  }
});
