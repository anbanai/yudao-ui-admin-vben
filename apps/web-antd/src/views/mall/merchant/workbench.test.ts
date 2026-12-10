import type { PropType } from 'vue';

import { createApp, defineComponent, h, reactive } from 'vue';

import { beforeEach, expect, it, vi } from 'vitest';

import Workbench from './workbench.vue';

const { getHistory, getMine, getTerms, getTypes, saveDraft, submit } =
  vi.hoisted(() => ({
    getHistory: vi.fn(),
    getTerms: vi.fn(),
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
  getHistory.mockResolvedValue([]);
  getTerms.mockResolvedValue({ available: false });
});
vi.mock('#/api/mall/product/merchant', () => ({
  getMerchantApplicationHistory: getHistory,
  getMerchantApplicationMine: getMine,
  getMerchantApplicationTerms: getTerms,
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

function prepareApplication() {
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
}

it('submits a complete application without consent when there are no published terms', async () => {
  prepareApplication();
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
    await vi.waitFor(() =>
      expect(host.textContent).toContain('所选经营类型无需上传资质文件'),
    );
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

it('从申请进度查看每次提交的主体资料及当时的签署记录', async () => {
  getHistory.mockResolvedValue([
    {
      id: 2,
      versionNo: 2,
      status: 10,
      companyName: '变更后企业',
      businessTypes: [],
      qualifications: [],
      agreementVersion: '服务-v2',
      privacyPolicyVersion: '隐私-v2',
      consentTime: '2026-11-02T10:00:00',
    },
    {
      id: 1,
      versionNo: 1,
      status: 20,
      companyName: '原企业',
      businessTypes: [],
      qualifications: [],
      agreementVersion: '服务-v1',
      privacyPolicyVersion: '隐私-v1',
      consentTime: '2026-11-01T10:00:00',
    },
  ]);
  const host = document.createElement('div');
  const app = createApp(Workbench);
  try {
    app.mount(host);
    await vi.waitFor(() => expect(host.textContent).toContain('第 2 版'));
    const versions = [...host.querySelectorAll('details')];
    expect(versions.map((item) => item.textContent)).toEqual([
      expect.stringContaining('变更后企业'),
      expect.stringContaining('原企业'),
    ]);
    expect(versions[1]?.textContent).toContain('服务-v1');
    expect(versions[1]?.textContent).toContain('隐私-v1');
    expect(versions[0]?.textContent).toContain('服务-v2');
    expect(versions[0]?.textContent).toContain('签署时间');
  } finally {
    app.unmount();
  }
});

it('确认页刷新协议后保留资料并要求重新勾选新版', async () => {
  prepareApplication();
  getTerms
    .mockResolvedValueOnce({
      available: true,
      revision: 1,
      agreementVersion: '协议一版',
    })
    .mockResolvedValueOnce({
      available: true,
      revision: 2,
      agreementVersion: '协议二版',
    });
  const host = document.createElement('div');
  const app = createApp(Workbench);
  const button = (label: string) =>
    [...host.querySelectorAll('button')].find(
      (item) => item.textContent.trim() === label,
    );
  try {
    app.mount(host);
    await vi.waitFor(() => expect(button('下一步')).toBeDefined());
    button('下一步')!.click();
    await vi.waitFor(() => expect(host.textContent).toContain('经营类型'));
    button('下一步')!.click();
    await vi.waitFor(() => expect(host.textContent).toContain('协议一版'));
    const checkbox = host.querySelector<HTMLInputElement>(
      'input[type=checkbox]',
    )!;
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(() => expect(button('提交审核')?.disabled).toBe(false));
    expect(button('刷新协议')).toBeDefined();
    button('刷新协议')!.click();
    await vi.waitFor(() => expect(host.textContent).toContain('协议二版'));
    expect(button('提交审核')?.disabled).toBe(true);
    expect(host.textContent).toContain('示例店铺');
    expect(submit).not.toHaveBeenCalled();
  } finally {
    app.unmount();
  }
});
