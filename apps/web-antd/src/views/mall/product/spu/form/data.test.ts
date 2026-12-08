import { describe, expect, it, vi } from 'vitest';

import { getCategoryList } from '#/api/mall/product/category';

vi.mock('#/api/member/level', () => ({
  getSimpleLevelList: async () => [{ id: 91, level: 12, name: '品鉴会员' }],
}));

vi.mock('#/api/mall/product/brand', () => ({
  getSimpleBrandList: vi.fn(),
}));
vi.mock('#/api/mall/product/category', () => ({
  getCategoryList: vi.fn(),
}));
vi.mock('#/api/mall/product/group', () => ({
  getSelectableGroupList: vi.fn(),
}));
vi.mock('#/api/mall/product/merchant', () => ({
  getSimpleMerchantList: vi.fn(),
}));
vi.mock('#/api/mall/trade/delivery/expressTemplate', () => ({
  getSimpleTemplateList: vi.fn(),
}));

describe('商品基础信息表单', () => {
  it('所属商家支持按编号和店铺名搜索', async () => {
    const { useInfoFormSchema } = await import('./data');
    let locked = false;
    const getProps = useInfoFormSchema(() => locked).find(
      (item) => item.fieldName === 'merchantId',
    )?.componentProps as () => {
      disabled: boolean;
      filterOption: (
        input: string,
        option: { label: string; value: number },
      ) => boolean;
    };
    const props = getProps();
    expect(props.disabled).toBe(false);
    locked = true;
    expect(getProps().disabled).toBe(true);
    const merchant = { label: '平台自营', value: 1 };

    expect(props.filterOption('1', merchant)).toBe(true);
    expect(props.filterOption('自营', merchant)).toBe(true);
    expect(props.filterOption('其他', merchant)).toBe(false);
  });

  it('允许选择已启用的一级分类及既有子分类', async () => {
    vi.mocked(getCategoryList).mockResolvedValue([
      { id: 1, parentId: 0, name: '茶器', picUrl: '', sort: 0, status: 0 },
      { id: 2, parentId: 1, name: '盖碗', picUrl: '', sort: 0, status: 0 },
      { id: 3, parentId: 1, name: '茶杯', picUrl: '', sort: 1, status: 1 },
    ]);
    const { useInfoFormSchema } = await import('./data');
    const categoryProps = useInfoFormSchema().find(
      (item) => item.fieldName === 'categoryId',
    )?.componentProps as { api: () => Promise<unknown> };

    expect(await categoryProps.api()).toMatchObject([
      {
        id: 1,
        name: '茶器',
        selectable: true,
        children: [
          { id: 2, selectable: true },
          { id: 3, selectable: false },
        ],
      },
    ]);
  });

  it('保留必填单分类并增加可选多分组', async () => {
    const { useInfoFormSchema } = await import('./data');
    const schema = useInfoFormSchema();
    const categoryField = schema.find(
      (item) => item.fieldName === 'categoryId',
    );
    const groupField = schema.find((item) => item.fieldName === 'groupIds');

    expect(categoryField).toMatchObject({
      component: 'ApiTreeSelect',
      rules: 'required',
    });
    expect(groupField).toMatchObject({
      component: 'ApiSelect',
      label: '商品分组',
    });
    expect(groupField?.rules).toBeUndefined();
    expect(groupField?.componentProps).toMatchObject({
      mode: 'multiple',
      labelField: 'label',
      valueField: 'id',
      disabledField: 'disabled',
      allowClear: false,
    });
  });

  it('商品名称、品牌、关键字和简介为必填字段，并提供预售配置', async () => {
    const { useInfoFormSchema } = await import('./data');
    const schema = useInfoFormSchema();
    for (const fieldName of ['name', 'brandId', 'keyword', 'introduction']) {
      expect(schema.find((item) => item.fieldName === fieldName)).toMatchObject(
        {
          rules: 'required',
        },
      );
    }
    expect(schema.find((item) => item.fieldName === 'isPreSale')).toMatchObject(
      {
        component: 'RadioGroup',
      },
    );
    expect(
      schema.find((item) => item.fieldName === 'deliveryDaysPreset'),
    ).toBeDefined();
  });

  it('有赞导入时商品关键字和简介可选，商品名称仍必填', async () => {
    const { useInfoFormSchema } = await import('./data');
    const schema = useInfoFormSchema(undefined, { importMode: true });
    for (const fieldName of ['keyword', 'introduction']) {
      expect(schema.find((item) => item.fieldName === fieldName)).toMatchObject(
        {
          fieldName,
          rules: undefined,
        },
      );
    }
    expect(schema.find((item) => item.fieldName === 'name')?.rules).toBe(
      'required',
    );
  });

  it('主图和轮播图允许 20MB 的 JPG、PNG、BMP', async () => {
    const { useInfoFormSchema } = await import('./data');
    const schema = useInfoFormSchema();
    for (const fieldName of ['picUrl', 'sliderPicUrls']) {
      expect(
        schema.find((item) => item.fieldName === fieldName)?.componentProps,
      ).toMatchObject({
        maxSize: 20,
        accept: ['jpg', 'jpeg', 'png', 'bmp', 'webp'],
        scene: 'product',
      });
    }
  });
});

describe('商品详情表单', () => {
  it('把富文本图片上传状态转发给商品表单', async () => {
    const { useDescriptionFormSchema } = await import('./data');
    const onUploadingChange = vi.fn();
    const descriptionField = useDescriptionFormSchema(onUploadingChange).find(
      (item) => item.fieldName === 'description',
    );

    const componentProps = descriptionField?.componentProps as
      | Record<string, any>
      | undefined;
    componentProps?.onUploadingChange(true);

    expect(onUploadingChange).toHaveBeenCalledWith(true);
    expect(componentProps?.imageUploadScene).toBe('product');
  });
});

describe('商品规格表单', () => {
  it('属性值不完整时不显示批量设置和规格列表', async () => {
    const { useSkuFormSchema } = await import('./data');
    const schema = useSkuFormSchema([
      {
        id: 1,
        name: '颜色',
        values: [],
      },
    ]);
    const batchField = schema.find((item) => item.fieldName === 'batchSkuList');
    const multiField = schema.find((item) => item.fieldName === 'multiSkuList');

    expect(batchField?.hide).toBe(true);
    expect(multiField?.hide).toBe(true);
  });

  it('固定使用多规格，不再暴露单规格切换', async () => {
    const { useSkuFormSchema } = await import('./data');
    const schema = useSkuFormSchema([], false);
    expect(schema.some((item) => item.fieldName === 'specType')).toBe(false);
    expect(schema.some((item) => item.fieldName === 'singleSkuList')).toBe(
      false,
    );
    expect(schema.some((item) => item.fieldName === 'multiSkuList')).toBe(true);
  });

  it('历史单规格商品在迁移属性前仍展示原 SKU 编辑表', async () => {
    const { useSkuFormSchema } = await import('./data');
    const schema = useSkuFormSchema([], false, true);
    expect(schema.some((item) => item.fieldName === 'legacySkuList')).toBe(
      true,
    );
  });
});

describe('商品其它设置表单', () => {
  it('提供限购、等级限购和积分抵扣比例', async () => {
    const { useOtherFormSchema } = await import('./data');
    const schema = useOtherFormSchema();
    expect(schema.find((item) => item.fieldName === 'buyLimit')).toMatchObject({
      component: 'InputNumber',
    });
    const tier = schema.find((item) => item.fieldName === 'buyLimitLevel');
    expect(tier?.component).toBe('ApiSelect');
    const props = tier?.componentProps as { api: () => Promise<unknown> };
    expect(await props.api()).toEqual([
      { label: '全部', value: 'ALL' },
      { label: '品鉴会员', value: 'L12' },
    ]);
    expect(
      schema.find((item) => item.fieldName === 'pointDiscountRate'),
    ).toMatchObject({
      component: 'InputNumber',
    });
  });
});
