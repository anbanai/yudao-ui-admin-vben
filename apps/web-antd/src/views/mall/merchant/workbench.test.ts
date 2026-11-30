import type { PropType } from 'vue';

import { createApp, defineComponent, h, reactive } from 'vue';

import { beforeEach, expect, it, vi } from 'vitest';

import Workbench from './workbench.vue';

const { getMine, getTypes, saveDraft, submit } = vi.hoisted(() => ({
  getMine: vi.fn(),
  getTypes: vi.fn(),
  saveDraft: vi.fn(),
  submit: vi.fn(),
}));

vi.mock('@vben/common-ui', () => ({
  Page: defineComponent(
    (_, { slots }) =>
      () =>
        h('main', slots.default?.()),
  ),
}));
const auth = reactive({
  onboardingPlatforms: null as
    | null
    | { id: number; name: string; recommended: boolean }[],
  confirmMerchantPlatform: vi.fn(),
  refreshMerchantAccess: vi.fn(),
});

vi.mock('#/store', () => ({ useAuthStore: () => auth }));
vi.mock('ant-design-vue', async (original) => ({
  ...(await original<typeof import('ant-design-vue')>()),
  Select: defineComponent({
    props: {
      options: {
        type: Array as PropType<{ label: string; value: number }[]>,
        default: () => [],
      },
      value: { type: Number, default: null },
    },
    emits: ['update:value'],
    setup(props, { emit }) {
      return () =>
        h(
          'select',
          {
            value: props.value ?? '',
            onChange: (event: Event) =>
              emit(
                'update:value',
                Number((event.target as HTMLSelectElement).value),
              ),
          },
          props.options.map((option: { label: string; value: number }) =>
            h('option', { value: option.value }, option.label),
          ),
        );
    },
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  auth.onboardingPlatforms = null;
  auth.confirmMerchantPlatform.mockImplementation(async () => {
    auth.onboardingPlatforms = null;
  });
  getMine.mockResolvedValue(null);
  getTypes.mockResolvedValue([]);
});
vi.mock('#/api/mall/product/merchant', () => ({
  getMerchantApplicationHistory: async () => [],
  getMerchantApplicationMine: getMine,
  getMerchantApplicationTerms: async () => ({ available: false }),
  getMerchantBusinessTypeList: getTypes,
  MerchantStatus: { APPROVED: 20, DRAFT: 0, PENDING: 10, REJECTED: 30 },
  saveMerchantApplicationDraft: saveDraft,
  submitMerchantApplication: submit,
}));

it.each(['application', 'business types'])(
  'allows a first draft only after retrying failed %s data',
  async (failure) => {
    getMine.mockResolvedValue(null);
    getTypes.mockResolvedValue([]);
    (failure === 'application' ? getMine : getTypes).mockRejectedValueOnce(
      new Error('请求的租户标识未传递'),
    );
    const host = document.createElement('div');
    const app = createApp(Workbench);
    try {
      app.mount(host);
      await vi.waitFor(() =>
        expect(host.querySelector('[aria-busy="false"]')).not.toBeNull(),
      );
      expect(host.textContent).not.toContain('保存草稿');
      const retry = [...host.querySelectorAll('button')].find((button) =>
        button.textContent.includes('重新加载'),
      );
      expect(retry).toBeDefined();
      retry!.click();
      await vi.waitFor(() => expect(host.textContent).toContain('保存草稿'));
    } finally {
      app.unmount();
    }
  },
);

it.each([
  { ids: [7], recommended: 0, expected: '7' },
  { ids: [4, 7], recommended: 7, expected: '7' },
  { ids: [4, 7], recommended: 0, expected: '' },
])(
  'selects the entry platform or waits for a choice ($ids / $recommended)',
  async ({ ids, recommended, expected }) => {
    auth.onboardingPlatforms = ids.map((id) => ({
      id,
      name: String(id),
      recommended: id === recommended,
    }));
    const host = document.createElement('div');
    const app = createApp(Workbench);
    try {
      app.mount(host);
      await vi.waitFor(() =>
        expect(host.querySelector('[aria-busy="false"]')).not.toBeNull(),
      );
      const select = host.querySelector('select')!;
      const confirm = host.querySelector('button')!;
      expect(getMine).not.toHaveBeenCalled();
      expect(select.value).toBe(expected);
      expect(confirm.disabled).toBe(!expected);
      select.value = String(ids[0]);
      select.dispatchEvent(new Event('change'));
      await vi.waitFor(() => expect(confirm.disabled).toBe(false));
      confirm.click();
      await vi.waitFor(() => expect(host.textContent).toContain('保存草稿'));
      expect(auth.confirmMerchantPlatform).toHaveBeenCalledWith(ids[0]);
    } finally {
      app.unmount();
    }
  },
);

it('shows how to recover when the platform has no enabled business types', async () => {
  const host = document.createElement('div');
  const app = createApp(Workbench);
  try {
    app.mount(host);
    await vi.waitFor(() =>
      expect(host.textContent).toContain('平台还没有启用经营类型'),
    );
    expect(host.textContent).toContain('保存草稿');
  } finally {
    app.unmount();
  }
});

it('submits a complete application without consent when there are no published terms', async () => {
  getMine.mockResolvedValue({
    businessTypes: ['RETAIL'],
    companyName: '示例商家有限公司',
    contactMobile: '13800000000',
    contactName: '示例联系人',
    creditCode: '91350100M000100Y43',
    legalPerson: '示例法人',
    name: '示例商家',
    qualifications: [],
    status: 0,
    storeName: '示例店铺',
  });
  getTypes.mockResolvedValue([
    { code: 'RETAIL', name: '零售', requirements: [] },
  ]);
  saveDraft.mockResolvedValue(1);
  submit.mockResolvedValue(true);

  const host = document.createElement('div');
  const app = createApp(Workbench);
  const button = (label: string) =>
    [...host.querySelectorAll('button')].find(
      (element) => element.textContent.trim() === label,
    );
  try {
    app.mount(host);
    await vi.waitFor(() => expect(button('下一步')).toBeDefined());
    button('下一步')!.click();
    await vi.waitFor(() => expect(host.textContent).toContain('经营类型'));
    button('下一步')!.click();
    await vi.waitFor(() => expect(button('提交审核')?.disabled).toBe(false));
    expect(host.querySelector('input[type="checkbox"]')).toBeNull();
    button('提交审核')!.click();
    await vi.waitFor(() =>
      expect(submit).toHaveBeenCalledExactlyOnceWith({ accepted: false }),
    );
  } finally {
    app.unmount();
  }
});
