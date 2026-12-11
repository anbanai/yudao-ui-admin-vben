/* eslint-disable vue/one-component-per-file */
import type { Component, PropType } from 'vue';

import { createApp, defineComponent, h, nextTick, ref } from 'vue';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { getSimpleBrandList } from '#/api/mall/product/brand';

const { getSpuMock, productFormTestState, submitAllFormMock } = vi.hoisted(
  () => ({
    getSpuMock: vi.fn(),
    productFormTestState: {
      isMerchantDisabled: (): boolean => false,
      onDescriptionUploadingChange: undefined as
        | ((uploading: boolean) => void)
        | undefined,
      permissions: [
        'product:youzan:import',
        'product:spu:create',
        'product:spu:update',
      ],
      route: { name: 'ProductSpuDetail', params: { id: '1' }, query: {} } as {
        name: string;
        params: Record<string, string>;
        query?: Record<string, string>;
      },
    },
    submitAllFormMock: vi.fn(async () => ({})),
  }),
);

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: {}, ...productFormTestState.route }),
}));

vi.mock('@vben/access', () => ({
  useAccess: () => ({
    hasAccessByCodes: (codes: string[]) =>
      codes.some((code) => productFormTestState.permissions.includes(code)),
  }),
}));

vi.mock('@vben/common-ui', () => ({
  Page: defineComponent({
    name: 'TestPage',
    setup(_, { slots }) {
      return () => h('main', slots.default?.());
    },
  }),
  useVbenModal: () => [defineComponent(() => () => null), { open: vi.fn() }],
}));

vi.mock('@vben/hooks', () => ({
  useTabs: () => ({ closeCurrentTab: vi.fn() }),
}));

vi.mock('@vben/utils', () => ({
  convertToInteger: (value: number) => value * 100,
  formatToFraction: (value: number) => value / 100,
}));

vi.mock('#/adapter/form', () => ({
  useVbenForm: (config: {
    handleValuesChange?: (
      values: Record<string, any>,
      fields: string[],
    ) => void;
  }) => {
    let mounted = false;
    let resolveMounted: (() => void) | undefined;
    const values = ref<Record<string, any>>({});
    const mountedPromise = new Promise<void>((resolve) => {
      resolveMounted = resolve;
    });
    const Form = defineComponent({
      name: 'TestForm',
      setup(_, { slots }) {
        mounted = true;
        resolveMounted?.();
        return () =>
          h('section', { 'data-testid': 'product-form' }, [
            values.value.name,
            slots.brandId &&
              h('input', {
                'data-testid': 'merchant',
                onChange: (event: Event) => {
                  values.value.merchantId = Number(
                    (event.target as HTMLInputElement).value,
                  );
                  config.handleValuesChange?.(values.value, ['merchantId']);
                },
              }),
            slots.brandId?.({
              componentProps: { value: values.value.brandId },
            }),
            slots.default?.(),
            slots.multiSkuList?.(),
          ]);
      },
    });
    const merged: Array<Record<string, any>> = [];
    const api: Record<string, any> = {
      getValues: vi.fn(async () => values.value),
      validate: vi.fn(async () => ({ valid: true })),
      merge(next: Record<string, any>) {
        merged.push(next);
        return api;
      },
      setDisabled: vi.fn(),
      setValues: vi.fn(async (fields: Record<string, any>) => {
        if (!mounted) {
          await mountedPromise;
        }
        values.value = { ...fields };
      }),
      setFieldValue: async (field: string, value: unknown) => {
        values.value[field] = value;
        config.handleValuesChange?.(values.value, [field]);
      },
      submitAllForm: async (combine: boolean) => {
        const fields = { ...values.value, ...(await submitAllFormMock()) };
        const parts = await Promise.all(
          [api, ...merged.splice(0)].map(async (part, index) => {
            const { valid } = await part.validate();
            if (!valid) return undefined;
            return index === 0 ? fields : {};
          }),
        );
        return combine ? Object.assign({}, ...parts) : parts;
      },
      updateSchema: vi.fn(),
    };
    return [Form, api];
  },
}));

vi.mock('#/api/mall/product/spu', () => ({
  createSpu: vi.fn(),
  getSpu: getSpuMock,
  updateSpu: vi.fn(),
}));

vi.mock('#/utils/operation-feedback', () => ({
  withOperationFeedback: (operation: () => Promise<unknown>) => operation(),
}));

vi.mock('#/api/mall/product/youzan-import', () => ({
  result: vi.fn(),
  supplement: vi.fn(),
  getProductDraft: vi.fn(),
  saveProductDraft: vi.fn(),
  createOfflineProductDraft: vi.fn(),
  getMigrationProgress: vi.fn(async () => ({
    started: false,
    merchantId: null,
    options: null,
    items: [],
  })),
  getAuthorizedYouzanProductMerchants: vi.fn(),
}));
vi.mock('#/api/mall/trade/delivery/expressTemplate', () => ({
  getSimpleTemplateList: vi.fn(async () => []),
}));
vi.mock('#/api/mall/product/brand', () => ({ getSimpleBrandList: vi.fn() }));

vi.mock('#/views/mall/product/spu/components', () => ({
  getPropertyList: () => [],
  SkuList: defineComponent({
    props: {
      propFormData: {
        type: Object as PropType<{ skus: { price: number }[] }>,
        required: true,
      },
    },
    setup(props, { expose }) {
      expose({ validateSku: () => {} });
      return () =>
        h('input', {
          'data-testid': 'price',
          onInput: (event: Event) => {
            const sku = props.propFormData.skus[0]!;
            sku.price = Number((event.target as HTMLInputElement).value);
          },
        });
    },
  }),
}));

vi.mock('./data', () => ({
  useDeliveryFormSchema: () => [],
  useDescriptionFormSchema: (
    onUploadingChange?: (uploading: boolean) => void,
  ) => {
    productFormTestState.onDescriptionUploadingChange = onUploadingChange;
    return [];
  },
  useInfoFormSchema: (isMerchantDisabled: () => boolean) => {
    productFormTestState.isMerchantDisabled = isMerchantDisabled;
    return [];
  },
  useOtherFormSchema: () => [],
  useSkuFormSchema: () => [],
}));

vi.mock('./modules/product-attributes.vue', () => ({
  default: defineComponent(() => () => h('div')),
}));

vi.mock('./modules/product-property-add-form.vue', () => ({
  default: defineComponent(() => () => h('div')),
}));

async function flushVueUpdates() {
  await Promise.resolve();
  await nextTick();
  await Promise.resolve();
  await nextTick();
}

describe('商品 SPU 详情加载', () => {
  let app: ReturnType<typeof createApp> | undefined;
  let host: HTMLDivElement | undefined;
  let formInstance: {
    activeTabName: string;
    deliveryFormApi: { validate: () => Promise<{ valid: boolean }> };
    formData: { skus: Record<string, unknown>[] };
    handleSubmit: () => Promise<void>;
    markUnsavedChanges: () => void;
    prepareSubmissionValues: (values: object) => {
      skus: { costPrice?: number; marketPrice?: number }[];
    };
    ruleConfig: { name: string; rule: (value: unknown) => boolean }[];
  };

  afterEach(() => {
    app?.unmount();
    host?.remove();
    app = undefined;
    host = undefined;
    productFormTestState.onDescriptionUploadingChange = undefined;
    productFormTestState.permissions = [
      'product:youzan:import',
      'product:spu:create',
      'product:spu:update',
    ];
    productFormTestState.route = {
      name: 'ProductSpuDetail',
      params: { id: '1' },
    };
    vi.clearAllMocks();
  });

  async function openForm() {
    app?.unmount();
    host?.remove();
    host = document.createElement('div');
    document.body.append(host);
    const { default: ProductForm } = await import('./index.vue');
    app = createApp(ProductForm);
    const root = app.mount(host);
    formInstance = (root.$ as unknown as { setupState: typeof formInstance })
      .setupState;
    await flushVueUpdates();
    return host;
  }

  function saveButton(page: HTMLElement) {
    return [...page.querySelectorAll('button')].find(
      (button) => button.textContent?.replaceAll(/\s/g, '') === '保存',
    );
  }

  function changePrice(page: HTMLElement, value: string) {
    const input = page.querySelector<HTMLInputElement>(
      '[data-testid="price"]',
    )!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  function chooseMerchant(page: HTMLElement, id: number) {
    const input = page.querySelector<HTMLInputElement>(
      '[data-testid="merchant"]',
    )!;
    input.value = String(id);
    input.dispatchEvent(new Event('change'));
  }

  it('成本价和市场价可留空，保存时按分提交', async () => {
    productFormTestState.route = { name: 'ProductSpuAdd', params: {} };
    await openForm();
    const { formData, prepareSubmissionValues, ruleConfig } = formInstance;
    for (const field of ['costPrice', 'marketPrice'] as const) {
      expect(formData.skus[0]![field]).toBeUndefined();
      const rule = ruleConfig.find(({ name }) => name === field)!.rule;
      for (const [value, cents] of [
        [undefined, undefined],
        [null, undefined],
        ['', undefined],
        [0, 0],
        [12.25, 1225],
      ] as const) {
        expect(rule(value)).toBe(true);
        formData.skus[0]![field] = value;
        expect(prepareSubmissionValues({}).skus[0]![field]).toBe(cents);
      }
      expect(rule(-1)).toBe(false);
    }
    expect(ruleConfig.find(({ name }) => name === 'price')!.rule(0)).toBe(
      false,
    );
  });

  const teaBrand = {
    id: 12,
    name: '茶器品牌',
    status: 0,
    picUrl: '',
    merchantId: 2,
  };

  it('旧商品补选商家后自动替换旧品牌并提交，重新打开仍显示正确品牌', async () => {
    const { updateSpu } = await import('#/api/mall/product/spu');
    productFormTestState.route = {
      name: 'ProductSpuEdit',
      params: { id: '42' },
    };
    const legacy = {
      id: 42,
      name: '盖碗',
      brandId: 3,
      skus: [],
      sliderPicUrls: [],
    };
    getSpuMock.mockResolvedValueOnce(legacy);
    vi.mocked(getSimpleBrandList).mockResolvedValue([teaBrand]);
    submitAllFormMock.mockResolvedValue({});
    const page = await openForm();
    chooseMerchant(page, 2);
    await vi.waitFor(() =>
      expect(page.textContent).toContain('已按所选商家更新品牌'),
    );
    expect(page.textContent).toContain(teaBrand.name);
    expect(getSimpleBrandList).toHaveBeenCalledWith({ merchantId: 2 });
    saveButton(page)!.click();
    await vi.waitFor(() =>
      expect(updateSpu).toHaveBeenCalledWith(
        expect.objectContaining({ id: 42, merchantId: 2, brandId: 12 }),
      ),
    );
    getSpuMock.mockResolvedValueOnce(vi.mocked(updateSpu).mock.calls[0]![0]);
    const reopened = await openForm();
    await vi.waitFor(() =>
      expect(reopened.textContent).toContain(teaBrand.name),
    );
    expect(reopened.textContent).not.toContain('已按所选商家更新品牌');
    expect(productFormTestState.isMerchantDisabled()).toBe(true);
  });

  it('物流校验失败时定位物流设置并阻止提交残缺的商品', async () => {
    const { createSpu } = await import('#/api/mall/product/spu');
    productFormTestState.route = { name: 'ProductSpuCreate', params: {} };
    vi.mocked(getSimpleBrandList).mockResolvedValueOnce([teaBrand]);
    submitAllFormMock.mockResolvedValue({ name: '盖碗' });
    const page = await openForm();
    chooseMerchant(page, 2);
    await vi.waitFor(() => expect(page.textContent).toContain(teaBrand.name));
    vi.mocked(formInstance.deliveryFormApi.validate).mockResolvedValue({
      valid: false,
    });
    await formInstance.handleSubmit();
    expect(createSpu).not.toHaveBeenCalled();
    expect(formInstance.activeTabName).toBe('delivery');
  });

  it('空列表和加载失败阻止保存，原页可重试刷新', async () => {
    const { updateSpu } = await import('#/api/mall/product/spu');
    productFormTestState.route = {
      name: 'ProductSpuEdit',
      params: { id: '42' },
    };
    getSpuMock.mockResolvedValueOnce({
      id: 42,
      name: '盖碗',
      brandId: 3,
      skus: [],
    });
    vi.mocked(getSimpleBrandList)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([teaBrand]);
    submitAllFormMock.mockResolvedValue({});
    const page = await openForm();
    chooseMerchant(page, 2);
    await vi.waitFor(() => expect(page.textContent).toContain('品牌加载失败'));
    expect(saveButton(page)!.disabled).toBe(true);
    const action = (label: string) =>
      [...page.querySelectorAll('button')].find(
        (button) => button.textContent?.replaceAll(/\s/g, '') === label,
      )!;
    action('重试').click();
    await vi.waitFor(() =>
      expect(page.textContent).toContain('该商家暂无启用品牌'),
    );
    await formInstance.handleSubmit();
    expect(updateSpu).not.toHaveBeenCalled();
    action('刷新品牌列表').click();
    await vi.waitFor(() => expect(page.textContent).toContain(teaBrand.name));
    expect(page.textContent).toContain('已按所选商家更新品牌');
    saveButton(page)!.click();
    await vi.waitFor(() =>
      expect(updateSpu).toHaveBeenCalledWith(
        expect.objectContaining({ name: '盖碗', brandId: 12, merchantId: 2 }),
      ),
    );
  });

  it('导入补资料慢响应及返回后都不能再次保存或切到普通写接口', async () => {
    const { result, supplement } =
      await import('#/api/mall/product/youzan-import');
    const { createSpu, updateSpu } = await import('#/api/mall/product/spu');
    const snapshot = (bindingState: 'BOUND' | 'UNBOUND') => ({
      batchId: 'batch',
      merchantId: '2',
      confirmed: true,
      unusedColumns: [],
      lines: [
        {
          action: 'PENDING',
          bindingState,
          row: {
            number: 2,
            item: {
              key: { sku: 'S', product: 'P' },
              hints: {},
              name: '合成茶',
              specification: '',
              cents: 500,
              stock: 1,
            },
          },
        },
      ],
    });
    productFormTestState.route = {
      name: 'ProductSpuAdd',
      params: {},
      query: { yzProduct: 'P', yzBatch: 'batch', yzMerchant: '2' },
    };
    vi.mocked(result)
      .mockResolvedValueOnce(snapshot('UNBOUND'))
      .mockResolvedValueOnce(snapshot('BOUND'));
    let finish!: (id: number) => void;
    vi.mocked(supplement).mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    submitAllFormMock.mockResolvedValue({ name: '合成茶' });
    const page = await openForm();
    const select = page.querySelector('select')!;
    select.value = 'S';
    select.dispatchEvent(new Event('change'));
    await nextTick();
    const save = [...page.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === '建为下架商品',
    )!;
    save.click();
    save.click();
    await vi.waitFor(() => expect(supplement).toHaveBeenCalledTimes(1));
    changePrice(page, '99');
    await nextTick();
    expect(save.disabled).toBe(true);
    save.click();
    finish(42);
    await vi.waitFor(() =>
      expect(page.textContent).toContain('来源商品已绑定'),
    );
    expect(saveButton(page)).toBeUndefined();
    expect(page.querySelector('[data-testid="price"]')).toBeNull();
    submitAllFormMock.mockResolvedValue({ name: '修改后的合成商品' });
    formInstance.markUnsavedChanges();
    const validations = submitAllFormMock.mock.calls.length;
    await formInstance.handleSubmit();
    expect(submitAllFormMock).toHaveBeenCalledTimes(validations);
    const returned = await openForm();
    await vi.waitFor(() =>
      expect(returned.textContent).toContain('来源商品已绑定'),
    );
    expect(saveButton(returned)).toBeUndefined();
    await formInstance.handleSubmit();
    expect(result).toHaveBeenCalledTimes(2);
    expect(supplement).toHaveBeenCalledTimes(1);
    expect(createSpu).not.toHaveBeenCalled();
    expect(updateSpu).not.toHaveBeenCalled();
  });

  const unassigned = {
    batchId: 'batch',
    confirmed: true,
    unusedColumns: [],
    lines: [
      {
        action: 'PENDING',
        bindingState: 'UNBOUND' as const,
        row: {
          number: 2,
          item: {
            key: { sku: 'S', product: 'P' },
            hints: {},
            name: '合成茶',
            specification: '单盒',
            cents: 500,
            stock: 2,
          },
        },
      },
    ],
  };

  it('保存未填完的草稿并在重新打开时还原商品字段、规格映射和修改的价格', async () => {
    const api = await import('#/api/mall/product/youzan-import');
    const spu = await import('#/api/mall/product/spu');
    productFormTestState.permissions = ['product:youzan:import'];
    productFormTestState.route = {
      name: 'ProductSpuAdd',
      params: {},
      query: { yzProduct: 'P', yzBatch: 'batch' },
    };
    vi.mocked(api.result).mockResolvedValue(unassigned);
    vi.mocked(api.getProductDraft).mockResolvedValueOnce({
      form: null,
      sourceByProperties: {},
      merchantId: null,
      spuId: null,
    });
    const page = await openForm();
    await vi.waitFor(() => expect(page.textContent).toContain('合成茶'));
    expect(page.textContent).not.toContain('建为下架商品');
    expect(page.textContent).not.toContain('发布上架');
    const select = page.querySelector('select')!;
    select.value = 'S';
    select.dispatchEvent(new Event('change'));
    changePrice(page, '9.25');
    await nextTick();
    const save = [...page.querySelectorAll('button')].find((item) =>
      item.textContent?.includes('保存草稿'),
    )!;
    save.click();
    await vi.waitFor(() => expect(api.saveProductDraft).toHaveBeenCalledOnce());
    const [saved] = vi.mocked(api.saveProductDraft).mock.calls[0]!;
    expect(saved).toMatchObject({
      batchId: 'batch',
      product: 'P',
      form: {
        name: '合成茶',
        skus: [expect.objectContaining({ price: 925, stock: 2 })],
      },
      sourceByProperties: { '': 'S' },
    });
    expect(saved.form).not.toHaveProperty('merchantId');
    expect(submitAllFormMock).not.toHaveBeenCalled();
    vi.mocked(api.getProductDraft).mockResolvedValueOnce({
      ...saved,
      form: { ...saved.form, name: '已修改的茶' },
      merchantId: null,
      spuId: null,
    });
    const reopened = await openForm();
    await vi.waitFor(() =>
      expect(reopened.textContent).toContain('已修改的茶'),
    );
    expect(reopened.querySelector('select')!.value).toBe('S');
    expect(api.getAuthorizedYouzanProductMerchants).not.toHaveBeenCalled();
    expect(spu.createSpu).not.toHaveBeenCalled();
    expect(spu.updateSpu).not.toHaveBeenCalled();
  });

  it.each([
    [null, null, null, 0, 'ALL', 0],
    [4, 'L12', 0.35, 4, 'L12', 0.35],
  ] as const)(
    '有赞草稿回填并保存其它设置 (%s, %s, %s)',
    async (
      buyLimit,
      buyLimitLevel,
      pointDiscountRate,
      quantity,
      tier,
      rate,
    ) => {
      const api = await import('#/api/mall/product/youzan-import');
      productFormTestState.route = {
        name: 'ProductSpuAdd',
        params: {},
        query: { yzProduct: 'P', yzBatch: 'batch' },
      };
      vi.mocked(api.result).mockResolvedValueOnce(unassigned);
      vi.mocked(api.getProductDraft).mockResolvedValueOnce({
        form: {
          name: '旧草稿',
          groupIds: [99],
          buyLimit,
          buyLimitLevel,
          pointDiscountRate,
        },
        sourceByProperties: {},
        merchantId: null,
        spuId: null,
      });
      const page = await openForm();
      await vi.waitFor(() => expect(page.textContent).toContain('旧草稿'));
      await formInstance.handleSubmit();
      expect(
        vi.mocked(api.saveProductDraft).mock.calls[0]?.[0].form,
      ).not.toHaveProperty('groupIds');
      expect(api.saveProductDraft).toHaveBeenCalledWith(
        expect.objectContaining({
          form: expect.objectContaining({
            buyLimit: quantity,
            buyLimitLevel: tier,
            pointDiscountRate: rate,
          }),
        }),
      );
    },
  );

  it('只在单件建为下架商品时加载商家和品牌，显式确认后创建', async () => {
    const api = await import('#/api/mall/product/youzan-import');
    const { getSimpleBrandList } = await import('#/api/mall/product/brand');
    productFormTestState.route = {
      name: 'ProductSpuAdd',
      params: {},
      query: { yzProduct: 'P', yzBatch: 'batch' },
    };
    vi.mocked(api.result).mockResolvedValue(unassigned);
    vi.mocked(api.getProductDraft).mockResolvedValueOnce({
      form: { name: '已编辑草稿', skus: [{ price: 925, stock: 2 }] },
      sourceByProperties: { '': 'S' },
      merchantId: null,
      spuId: null,
    });
    const merchant = '9007199254740993';
    vi.mocked(api.getAuthorizedYouzanProductMerchants).mockResolvedValueOnce([
      { id: merchant, name: '茶铺' },
    ]);
    vi.mocked(getSimpleBrandList).mockResolvedValueOnce([
      { id: 12, name: '茶品牌', picUrl: '', sort: 0, status: 0 },
    ]);
    const page = await openForm();
    await vi.waitFor(() => expect(page.textContent).toContain('已编辑草稿'));
    expect(api.getAuthorizedYouzanProductMerchants).not.toHaveBeenCalled();
    const button = (name: string) =>
      [...document.querySelectorAll('button')].find(
        (item) => item.textContent?.trim() === name,
      )!;
    expect(button('发布上架')).toBeUndefined();
    button('建为下架商品').click();
    await vi.waitFor(() => expect(button('确认创建')).toBeDefined());
    expect(button('确认创建').disabled).toBe(true);
    async function selectOption(index: number, label: string) {
      const selects = document.querySelectorAll(
        '.ant-modal .ant-select-selector',
      );
      selects[index]!.dispatchEvent(
        new MouseEvent('mousedown', { bubbles: true }),
      );
      const option = () =>
        [
          ...document.querySelectorAll<HTMLElement>('.ant-select-item-option'),
        ].find((item) => item.textContent?.includes(label));
      await vi.waitFor(() => expect(option()).toBeDefined());
      option()!.click();
    }
    await selectOption(0, '茶铺');
    await vi.waitFor(() =>
      expect(getSimpleBrandList).toHaveBeenCalledWith({ merchantId: merchant }),
    );
    await selectOption(1, '茶品牌');
    await vi.waitFor(() => expect(button('确认创建').disabled).toBe(false));
    expect(api.createOfflineProductDraft).not.toHaveBeenCalled();
    button('确认创建').click();
    await vi.waitFor(() => expect(page.textContent).toContain('商品已创建'));
    expect(api.createOfflineProductDraft).toHaveBeenCalledWith(
      merchant,
      expect.objectContaining({
        batchId: 'batch',
        product: 'P',
        form: expect.objectContaining({
          brandId: 12,
          status: 0,
          skus: [expect.objectContaining({ price: 925 })],
        }),
      }),
    );
  });

  it.each([false, true])(
    '迁移草稿使用对应商家和品牌，多商家批次 %s',
    async (multiple) => {
      const api = await import('#/api/mall/product/youzan-import');
      const { getSimpleBrandList } = await import('#/api/mall/product/brand');
      const merchant = '9007199254740993';
      vi.mocked(api.result).mockResolvedValue(unassigned);
      vi.mocked(api.getProductDraft).mockResolvedValueOnce({
        form: { name: '迁移草稿', skus: [{ price: 925, stock: 2 }] },
        sourceByProperties: { '': 'S' },
        merchantId: null,
        spuId: null,
      });
      vi.mocked(api.getMigrationProgress).mockResolvedValueOnce({
        started: true,
        merchantId: multiple ? null : merchant,
        merchantIds: multiple ? ['12', merchant] : [merchant],
        items: multiple
          ? [
              {
                product: 'P',
                name: '商品',
                merchantId: merchant,
                brandId: 2,
                status: 'DRAFT',
                issues: [],
                imageCount: 0,
                spuId: null,
              },
            ]
          : [],
        options: {
          merchantId: merchant,
          brandId: 2,
          deliveryTypes: [2],
          categoryOverrides: {},
          categoryPictures: {},
          products: multiple ? { P: { merchantId: merchant, brandId: 2 } } : {},
          merchants: {},
        },
      });
      vi.mocked(api.getAuthorizedYouzanProductMerchants).mockResolvedValueOnce([
        { id: merchant, name: '批次商家' },
      ]);
      vi.mocked(getSimpleBrandList).mockResolvedValueOnce([
        { id: 2, name: '批次品牌', picUrl: '', status: 0 },
      ]);
      productFormTestState.route = {
        name: 'ProductSpuAdd',
        params: {},
        query: { yzProduct: 'P', yzBatch: 'batch' },
      };
      const page = await openForm();
      await vi.waitFor(() => expect(page.textContent).toContain('迁移草稿'));
      const button = (label: string) =>
        [...document.querySelectorAll('button')].find(
          (item) => item.textContent?.trim() === label,
        )!;
      button('建为下架商品').click();
      await vi.waitFor(() => expect(button('确认创建')?.disabled).toBe(false));
      expect(
        document.querySelector<HTMLInputElement>('#offline-youzan-merchant')
          ?.disabled,
      ).toBe(true);
      expect(
        document.querySelector<HTMLInputElement>('#offline-youzan-brand')
          ?.disabled,
      ).toBe(multiple);
      expect(document.querySelector('.ant-modal')?.textContent).toContain(
        '批次品牌',
      );
      button('确认创建').click();
      await vi.waitFor(() =>
        expect(api.createOfflineProductDraft).toHaveBeenCalledWith(
          merchant,
          expect.objectContaining({
            form: expect.objectContaining({ brandId: 2, status: 0 }),
          }),
        ),
      );
    },
  );

  it('加载失败后阻止普通商品写入，重试后可继续编辑', async () => {
    const api = await import('#/api/mall/product/youzan-import');
    const spu = await import('#/api/mall/product/spu');
    productFormTestState.route = {
      name: 'ProductSpuAdd',
      params: {},
      query: { yzProduct: 'P', yzBatch: 'batch' },
    };
    vi.mocked(api.result).mockResolvedValue(unassigned);
    vi.mocked(api.getProductDraft)
      .mockRejectedValueOnce(new Error('草稿加载失败'))
      .mockResolvedValueOnce({
        form: null,
        sourceByProperties: {},
        merchantId: null,
        spuId: null,
      });
    const page = await openForm();
    await vi.waitFor(() =>
      expect(page.textContent).toContain('商品详情加载失败'),
    );
    await formInstance.handleSubmit();
    expect(api.saveProductDraft).not.toHaveBeenCalled();
    expect(spu.createSpu).not.toHaveBeenCalled();
    const retry = [...page.querySelectorAll('button')].find(
      (item) => item.textContent?.replaceAll(/\s/g, '') === '重试',
    )!;
    retry.click();
    await vi.waitFor(() => expect(page.textContent).toContain('合成茶'));
  });

  it('新建商品保存成功后立即锁定商家，同页可继续改价', async () => {
    const { createSpu, updateSpu } = await import('#/api/mall/product/spu');
    productFormTestState.route = { name: 'ProductSpuCreate', params: {} };
    vi.mocked(createSpu)
      .mockRejectedValueOnce(new Error('保存失败'))
      .mockResolvedValueOnce(42);
    vi.mocked(getSimpleBrandList).mockResolvedValueOnce([teaBrand]);
    submitAllFormMock.mockResolvedValue({ name: '合成茶' });
    const page = await openForm();
    chooseMerchant(page, 2);
    await vi.waitFor(() => expect(page.textContent).toContain(teaBrand.name));
    expect(productFormTestState.isMerchantDisabled()).toBe(false);

    await expect(formInstance.handleSubmit()).rejects.toThrow('保存失败');
    expect(productFormTestState.isMerchantDisabled()).toBe(false);
    await formInstance.handleSubmit();
    expect(createSpu).toHaveBeenCalledTimes(2);
    expect(productFormTestState.isMerchantDisabled()).toBe(true);
    changePrice(page, '7');
    await nextTick();
    await formInstance.handleSubmit();
    expect(updateSpu).toHaveBeenCalledWith(
      expect.objectContaining({ id: 42, merchantId: 2 }),
    );
  });

  it('普通编辑入口修改价格仍调用 updateSpu', async () => {
    const { supplement } = await import('#/api/mall/product/youzan-import');
    const { createSpu, updateSpu } = await import('#/api/mall/product/spu');
    productFormTestState.route = {
      name: 'ProductSpuEdit',
      params: { id: '42' },
    };
    vi.mocked(getSimpleBrandList).mockResolvedValueOnce([teaBrand]);
    getSpuMock.mockResolvedValue({
      brandId: 12,
      id: 42,
      merchantId: 2,
      name: '合成茶',
      skus: [{ price: 500, stock: 1 }],
      sliderPicUrls: [],
    });
    submitAllFormMock.mockResolvedValue({
      id: 42,
      merchantId: 2,
      name: '合成茶',
    });
    const page = await openForm();
    await vi.waitFor(() => expect(page.textContent).toContain('合成茶'));
    await flushVueUpdates();
    expect(productFormTestState.isMerchantDisabled()).toBe(true);
    changePrice(page, '7');
    await nextTick();
    saveButton(page)!.click();
    await vi.waitFor(() =>
      expect(updateSpu).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 42,
          skus: [expect.objectContaining({ price: 700 })],
        }),
      ),
    );
    expect(createSpu).not.toHaveBeenCalled();
    expect(supplement).not.toHaveBeenCalled();
  });

  it('详情骨架开启时仍能完成表单回填并显示内容', async () => {
    getSpuMock.mockResolvedValue({
      id: 1,
      name: '测试商品',
      skus: [],
      sliderPicUrls: [],
    });
    const productFormModule = await import('./index.vue');
    const ProductForm = productFormModule.default as Component;
    host = document.createElement('div');
    document.body.append(host);
    app = createApp(ProductForm);
    app.mount(host);

    await flushVueUpdates();

    expect(getSpuMock).toHaveBeenCalledWith('1');
    expect(host.querySelector('.ant-card-loading')).toBeNull();
    const forms = host.querySelectorAll('[data-testid="product-form"]');
    expect(forms).toHaveLength(5);
    expect([...forms].every((form) => form.textContent === '测试商品')).toBe(
      true,
    );
  });

  it('商品详情图片上传期间禁用保存', async () => {
    productFormTestState.route = { name: 'ProductSpuCreate', params: {} };
    const productFormModule = await import('./index.vue');
    const ProductForm = productFormModule.default as Component;
    host = document.createElement('div');
    document.body.append(host);
    app = createApp(ProductForm);
    app.mount(host);
    await flushVueUpdates();

    const saveButton = [...host.querySelectorAll('button')].find(
      (button) => button.textContent?.replaceAll(/\s/g, '') === '保存',
    );
    expect(saveButton).toBeDefined();
    expect((saveButton as HTMLButtonElement).disabled).toBe(false);

    productFormTestState.onDescriptionUploadingChange?.(true);
    await nextTick();

    expect((saveButton as HTMLButtonElement).disabled).toBe(true);
    saveButton?.click();
    expect(submitAllFormMock).not.toHaveBeenCalled();
  });
});
