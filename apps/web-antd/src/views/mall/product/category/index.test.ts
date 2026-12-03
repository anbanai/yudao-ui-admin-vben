import { createApp } from 'vue';

import { useAccessStore } from '@vben/stores';

import { createPinia } from 'pinia';
import { expect, it, vi } from 'vitest';

import CategoryList from './index.vue';

vi.mock('@vben/common-ui', () => ({
  Page: { template: '<main><slot /></main>' },
  DocAlert: {},
  useVbenModal: () => [{ template: '<div />' }, {}],
}));
vi.mock('@vben/icons', () => ({ IconifyIcon: { template: '<i />' } }));
vi.mock('./data', () => ({
  useGridColumns: () => [],
  useGridFormSchema: () => [],
}));
vi.mock('./modules/form.vue', () => ({ default: {} }));
vi.mock('#/api/mall/product/category', () => ({
  getCategoryList: vi.fn(),
  deleteCategory: vi.fn(),
}));
vi.mock('#/locales', () => ({ $t: (key: string) => key }));
vi.mock('vue-router', () => ({ useRouter: () => ({}) }));
vi.mock('#/adapter/vxe-table', async () => ({
  ...(await import('#/components/table-action')),
  useVbenVxeGrid: () => [
    {
      template:
        '<div><section v-for="row in [{id: 1, parentId: 0}, {id: 2, parentId: 1}]" :key="row.id"><slot name="actions" :row="row" /></section></div>',
    },
    {},
  ],
}));

it('在一级分类提供新增下级，在二级分类留出查看商品和删除的位置', () => {
  const app = createApp(CategoryList);
  const pinia = createPinia();
  app.use(pinia);
  useAccessStore(pinia).setAccessCodes([
    'product:category:create',
    'product:category:update',
    'product:category:delete',
  ]);
  const host = document.createElement('div');
  app.mount(host);
  try {
    const actions = [...host.querySelectorAll('section')].map((row) =>
      [...row.querySelectorAll('button')].map((button) =>
        button.textContent?.trim(),
      ),
    );
    expect(actions).toEqual([
      ['新增下级', 'common.edit', 'common.delete'],
      ['common.edit', '查看商品', 'common.delete'],
    ]);
  } finally {
    app.unmount();
  }
});
