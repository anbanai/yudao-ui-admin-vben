import type { Component, Slots } from 'vue';

import { createApp, h } from 'vue';

import { afterEach, expect, it, vi } from 'vitest';

import SkuList from './sku-list.vue';
import SpuSelect from './spu-select.vue';

const sku = {
  id: 10,
  price: 3900,
  marketPrice: 4900,
  costPrice: 1500,
  firstBrokeragePrice: 125,
  secondBrokeragePrice: '50',
};
const spu = {
  id: 1,
  skus: [sku, { id: 11, price: '3999' }, { id: 12, price: 0 }],
  memberPriceEnabled: true,
  subCommissionType: true,
};

vi.mock('#/api/mall/product/spu', () => ({
  getSpu: async () => structuredClone(spu),
}));
vi.mock('#/api/member/level', () => ({
  getSimpleLevelList: async () => [
    { id: 1, name: '金卡', discountPercent: 90 },
  ],
}));
vi.mock('#/components/upload', () => ({ ImageUpload: 'div' }));
vi.mock('./spu-select-data', () => ({
  useGridColumns: () => [],
  useGridFormSchema: () => [],
}));
vi.mock('ant-design-vue', () => ({
  Image: 'img',
  Modal: {
    inheritAttrs: false,
    render(this: { $slots: Slots }) {
      return this.$slots.default?.();
    },
  },
}));
vi.mock('#/adapter/vxe-table', () => ({
  useVbenVxeGrid: ({
    gridEvents,
  }: {
    gridEvents: {
      toggleRowExpand: (event: { expanded: boolean; row: typeof spu }) => void;
    };
  }) => [
    {
      mounted() {
        gridEvents.toggleRowExpand({ row: spu, expanded: true });
      },
      render(this: { $slots: Slots }) {
        return this.$slots.expand_content?.({ row: spu });
      },
    },
    {},
  ],
  VxeTable: {
    props: ['data'],
    render(this: { $slots: Slots }) {
      return h('div', this.$slots.default?.());
    },
  },
  VxeColumn: {
    props: ['title'],
    render(this: {
      $parent: { data: unknown[] };
      $slots: Slots;
      title: string;
    }) {
      return h(
        'div',
        this.$parent.data.map((row) =>
          h('div', [this.title, this.$slots.default?.({ row })]),
        ),
      );
    },
  },
}));

const root = document.createElement('div');
let app: ReturnType<typeof createApp>;
afterEach(() => app.unmount());

function mount(component: Component, props: Record<string, unknown>) {
  app = createApp(component, props);
  app.mount(root);
}

function salesPrices() {
  return root.textContent?.match(/销售价\(元\)\d+\.\d{2}/g);
}

const expectedPrices = ['销售价(元)39.00', '销售价(元)39.99', '销售价(元)0.00'];

it('营销选品展开规格时分转元，隐藏历史价格', async () => {
  mount(SpuSelect, { isSelectSku: true });
  await vi.waitFor(() => expect(root.textContent).toContain('金卡会员价(元)'));
  expect(salesPrices()).toEqual(expectedPrices);
  expect(root.textContent).not.toMatch(/市场价|成本价/);
  expect(root.textContent).toContain('金卡会员价(元)35.10');
  expect(root.textContent).toContain('金卡会员价(元)35.99');
  expect(root.textContent).toContain('一级返佣(元)1.25');
  expect(root.textContent).toContain('二级返佣(元)0.50');
});

it('活动配置不展示历史价格', () => {
  mount(SkuList, { isActivityComponent: true, propFormData: spu });
  expect(salesPrices()).toEqual(expectedPrices);
  expect(root.textContent).not.toMatch(/市场价|成本价/);
});

it('商品详情仍以元显示历史价格', () => {
  mount(SkuList, {
    isDetail: true,
    propFormData: { skus: [{ price: 39, marketPrice: 49, costPrice: 15 }] },
  });
  expect(root.textContent).toContain('销售价(元)39.00');
  expect(root.textContent).toContain('市场价(元)49.00');
  expect(root.textContent).toContain('成本价(元)15.00');
});
