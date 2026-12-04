import type {
  MigrationItem,
  MigrationProgress,
} from '#/api/mall/product/youzan-import';

import { createApp, h, nextTick } from 'vue';

import { ConfigProvider } from 'ant-design-vue';
import { afterEach, expect, it, vi } from 'vitest';

import { getSimpleBrandList } from '#/api/mall/product/brand';
import * as api from '#/api/mall/product/youzan-import';
import { getSimpleTemplateList } from '#/api/mall/trade/delivery/expressTemplate';

import MigrationPanel from './migration-panel.vue';

vi.mock('#/api/mall/product/brand', () => ({ getSimpleBrandList: vi.fn() }));
vi.mock('#/api/mall/trade/delivery/expressTemplate', () => ({
  getSimpleTemplateList: vi.fn(),
}));
vi.mock('#/api/mall/product/youzan-import', () => ({
  getMigrationPreview: vi.fn(),
  getMigrationProgress: vi.fn(),
  getAuthorizedYouzanProductMerchants: vi.fn(),
  startMigration: vi.fn(),
  retryMigrationItem: vi.fn(),
}));
const merchantId = '9007199254740993';
const secondMerchantId = '12';
const idle: MigrationProgress = {
  started: false,
  items: [],
  options: null,
  merchantId: null,
  merchantIds: [],
};
function status(state: MigrationItem['status']): MigrationProgress {
  return {
    ...idle,
    started: true,
    merchantId,
    merchantIds: [merchantId],
    items: [
      {
        product: 'P1',
        name: '茶叶',
        status: state,
        imageCount: 2,
        spuId: state === 'DONE' ? '123' : null,
        issues: state === 'DRAFT' ? ['主图下载失败'] : [],
        merchantId,
        brandId: 2,
      },
    ],
  };
}
const edit = vi.fn();
let app: ReturnType<typeof createApp>;
function mount(canCreate = true) {
  const host = document.createElement('div');
  document.body.append(host);
  app = createApp({
    render: () =>
      h(
        ConfigProvider,
        { getPopupContainer: (trigger) => trigger?.parentElement ?? host },
        () =>
          h(MigrationPanel, {
            batchId: 'batch',
            eligible: true,
            canCreate,
            disabled: false,
            onEdit: edit,
          }),
      ),
  });
  app.mount(host);
  return host;
}
function button(label: string) {
  return [...document.querySelectorAll('button')].find(
    (item) => item.textContent?.trim() === label,
  )!;
}
async function select(id: string, label: string) {
  await vi.waitFor(() =>
    expect(document.querySelector(id), `未找到控件 ${id}`).not.toBeNull(),
  );
  const select = document.querySelector(id)!.closest('.ant-select')!;
  const input = select.querySelector('input')!;
  await vi.waitFor(() => {
    expect(select.classList.contains('ant-select-disabled')).toBe(false);
    expect(select.classList.contains('ant-select-loading')).toBe(false);
  });
  input.focus();
  select
    .querySelector('.ant-select-selector')!
    .dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  const findOption = () =>
    [
      ...select.querySelectorAll<HTMLElement>(
        '.ant-select-dropdown .ant-select-item-option',
      ),
    ].find((item) => item.textContent === label);
  await vi.waitFor(() =>
    expect(findOption(), `未找到选项 ${label}（${id}）`).toBeDefined(),
  );
  findOption()!.click();
  input.blur();
  await nextTick();
}
afterEach(() => {
  app?.unmount();
  document.body.replaceChildren();
  vi.resetAllMocks();
});

it('按商品选择不同商家品牌并分别配置配送，分类只允许匹配现有分类', async () => {
  vi.mocked(api.getMigrationProgress).mockResolvedValue(idle);
  vi.mocked(api.getMigrationPreview).mockResolvedValue({
    categories: [{ id: 7, name: '茶', parentId: null }],
    paths: [
      { path: '饮品/茶', name: '茶', action: 'CHOOSE', candidates: [7] },
      { path: '礼盒', name: '礼盒', action: 'CHOOSE', candidates: [] },
    ],
    disabledGroups: ['旧分组'],
    groupChoices: [
      { name: '香甜红茶', action: 'MATCH', candidates: [5] },
      { name: '待手动映射', action: 'CHOOSE', candidates: [] },
    ],
    groupOptions: [
      { id: 5, name: '香甜红茶' },
      { id: 6, name: '茶叶推荐' },
    ],
    products: [
      { product: 'P1', name: '茶叶' },
      { product: 'P2', name: '点心' },
    ],
  });
  vi.mocked(api.getAuthorizedYouzanProductMerchants).mockResolvedValue([
    { id: merchantId, name: '茶铺' },
    { id: secondMerchantId, name: '点心铺' },
  ]);
  vi.mocked(getSimpleBrandList).mockImplementation(async (params = {}) => {
    const selected = String(params.merchantId ?? '');
    return [
      {
        id: selected === merchantId ? 2 : 3,
        name: selected === merchantId ? '茶品牌' : '点心品牌',
        picUrl: '',
        status: 0,
      },
    ];
  });
  vi.mocked(getSimpleTemplateList).mockResolvedValue([
    {
      id: 22,
      name: '快递模板',
      chargeMode: 1,
      sort: 1,
      charges: [],
      frees: [],
    },
  ]);
  vi.mocked(api.startMigration).mockResolvedValue(status('RUNNING'));
  const host = mount();
  await vi.waitFor(() => expect(host.textContent).toContain('茶叶'));
  expect(host.textContent).not.toContain('旧分组');
  const start = button('创建商品并保持下架');
  expect(start.disabled).toBe(true);
  await select('[aria-label="目标商家 茶叶"]', '茶铺');
  await select('[aria-label="品牌 茶叶"]', '茶品牌');
  await select('[aria-label="目标商家 点心"]', '点心铺');
  await vi.waitFor(() =>
    expect(getSimpleBrandList).toHaveBeenCalledWith({
      merchantId: secondMerchantId,
    }),
  );
  await select('[aria-label="品牌 点心"]', '点心品牌');
  const deliveryChoices = host.querySelectorAll<HTMLInputElement>(
    '.ant-checkbox-group input[type=checkbox]',
  );
  deliveryChoices[0]!.click();
  deliveryChoices[3]!.click();
  await select('[aria-label="运费模板 12"]', '快递模板');
  expect(start.disabled).toBe(true);
  await select('[aria-label="目标分类 饮品/茶"]', '茶（#7）');
  await select('[aria-label="目标分类 礼盒"]', '茶（#7）');
  expect(start.disabled).toBe(true);
  await select('[aria-label="目标分组 待手动映射"]', '茶叶推荐（#6）');
  await vi.waitFor(() => expect(start.disabled).toBe(false));
  start.click();
  await vi.waitFor(() =>
    expect(api.startMigration).toHaveBeenCalledWith('batch', {
      products: {
        P1: { merchantId, brandId: 2 },
        P2: { merchantId: secondMerchantId, brandId: 3 },
      },
      merchants: {
        '12': { deliveryTypes: [1], deliveryTemplateId: 22 },
        [merchantId]: { deliveryTypes: [2], deliveryTemplateId: undefined },
      },
      categoryOverrides: { '饮品/茶': 7, 礼盒: 7 },
      groupOverrides: { 香甜红茶: 5, 待手动映射: 6 },
    }),
  );
  await vi.waitFor(() => expect(host.textContent).toContain('创建中 1 件'));
});

it('跨页批量分配商家和品牌，只更新勾选的商品', async () => {
  vi.mocked(api.getMigrationProgress).mockResolvedValue(idle);
  vi.mocked(api.getMigrationPreview).mockResolvedValue({
    categories: [{ id: 7, name: '茶', parentId: null }],
    paths: [{ path: '饮品/茶', name: '茶', action: 'CHOOSE', candidates: [7] }],
    disabledGroups: [],
    groupChoices: [],
    groupOptions: [],
    products: Array.from({ length: 11 }, (_, index) => ({
      product: `P${index + 1}`,
      name: `商品 ${index + 1}`,
    })),
  });
  vi.mocked(api.getAuthorizedYouzanProductMerchants).mockResolvedValue([
    { id: merchantId, name: '茶铺' },
    { id: secondMerchantId, name: '点心铺' },
  ]);
  vi.mocked(getSimpleBrandList).mockImplementation(
    async ({ merchantId: id } = {}) => [
      id === merchantId
        ? { id: 2, name: '茶品牌', picUrl: '', status: 0 }
        : { id: 3, name: '点心品牌', picUrl: '', status: 0 },
    ],
  );
  vi.mocked(api.startMigration).mockResolvedValue(status('RUNNING'));
  const host = mount();
  const row = (product: string) =>
    host.querySelector(`tr[data-row-key="${product}"]`);
  const check = (product: string, label: string) =>
    row(product)?.querySelector<HTMLInputElement>(
      `input[aria-label="${label}"]`,
    );
  const goToPage = async (page: number) => {
    host.querySelector<HTMLElement>(`.ant-pagination-item-${page}`)!.click();
    await nextTick();
  };
  await select('[aria-label="目标商家 商品 2"]', '点心铺');
  await select('[aria-label="品牌 商品 2"]', '点心品牌');
  expect(button('应用到所选商品')?.disabled).toBe(true);
  expect(check('P1', '选择商品 1（P1）')).toBeTruthy();
  check('P1', '选择商品 1（P1）')!.click();
  await goToPage(2);
  check('P11', '选择商品 11（P11）')!.click();
  await nextTick();
  expect(host.textContent).toContain('已选 2 件');

  await select('[aria-label="批量目标商家"]', '茶铺');
  expect(button('应用到所选商品').disabled).toBe(true);
  await select('[aria-label="批量品牌"]', '茶品牌');
  button('应用到所选商品').click();
  await nextTick();
  expect(row('P11')?.textContent).toContain('茶品牌');
  await goToPage(1);
  expect(row('P1')?.textContent).toContain('茶品牌');
  expect(row('P2')?.textContent).toContain('点心品牌');
  expect(row('P3')?.textContent).toContain('选择已有商家');

  button('全选整批（11 件）').click();
  await nextTick();
  expect(host.textContent).toContain('已选 11 件');
  button('应用到所选商品').click();
  await nextTick();
  expect(row('P3')?.textContent).toContain('茶品牌');
  await goToPage(2);
  expect(row('P11')?.textContent).toContain('茶品牌');
  await select('[aria-label="目标商家 商品 11"]', '点心铺');
  await select('[aria-label="品牌 商品 11"]', '点心品牌');
  const pickupChoices = [
    ...host.querySelectorAll('.ant-checkbox-group label'),
  ].filter((item) => item.textContent?.includes('到店自提'));
  expect(pickupChoices).toHaveLength(2);
  for (const choice of pickupChoices) choice.querySelector('input')!.click();
  await select('[aria-label="目标分类 饮品/茶"]', '茶（#7）');
  await vi.waitFor(() =>
    expect(button('创建商品并保持下架').disabled).toBe(false),
  );
  button('创建商品并保持下架').click();
  await vi.waitFor(() => expect(api.startMigration).toHaveBeenCalledOnce());
  const [, options] = vi.mocked(api.startMigration).mock.calls[0]!;
  expect(options.products).toEqual({
    ...Object.fromEntries(
      Array.from({ length: 10 }, (_, index) => [
        `P${index + 1}`,
        { merchantId, brandId: 2 },
      ]),
    ),
    P11: { merchantId: secondMerchantId, brandId: 3 },
  });
  expect(options.merchants).toEqual({
    [merchantId]: { deliveryTypes: [2], deliveryTemplateId: undefined },
    [secondMerchantId]: { deliveryTypes: [2], deliveryTemplateId: undefined },
  });
  expect(options.categoryOverrides).toEqual({ '饮品/茶': 7 });
});

it('重新加载失败或为空的品牌列表，切换商家时重置批量品牌', async () => {
  vi.mocked(api.getMigrationProgress).mockResolvedValue(idle);
  vi.mocked(api.getMigrationPreview).mockResolvedValue({
    categories: [],
    paths: [],
    disabledGroups: [],
    groupChoices: [],
    groupOptions: [],
    products: [{ product: 'P1', name: '茶叶' }],
  });
  vi.mocked(api.getAuthorizedYouzanProductMerchants).mockResolvedValue([
    { id: merchantId, name: '茶铺' },
    { id: secondMerchantId, name: '点心铺' },
  ]);
  vi.mocked(getSimpleBrandList)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([{ id: 2, name: '茶品牌', picUrl: '', status: 0 }])
    .mockResolvedValueOnce([
      { id: 3, name: '点心品牌', picUrl: '', status: 0 },
    ]);
  const host = mount();
  await select('[aria-label="批量目标商家"]', '茶铺');
  button('全选整批（1 件）').click();
  await vi.waitFor(() => expect(button('重新加载品牌')).toBeDefined());
  button('重新加载品牌').click();
  await vi.waitFor(() =>
    expect(host.textContent).toContain('该商家暂无启用品牌'),
  );
  button('刷新品牌列表').click();
  await vi.waitFor(() =>
    expect(host.textContent).not.toContain('该商家暂无启用品牌'),
  );
  await select('[aria-label="批量品牌"]', '茶品牌');
  expect(button('应用到所选商品').disabled).toBe(false);
  await select('[aria-label="批量目标商家"]', '点心铺');
  expect(button('应用到所选商品').disabled).toBe(true);
  await select('[aria-label="批量品牌"]', '点心品牌');
  button('应用到所选商品').click();
  await nextTick();
  expect(host.querySelector('tr[data-row-key="P1"]')?.textContent).toContain(
    '点心品牌',
  );
});

it('轮询后展示逐件异常，支持人工编辑以及请求失败后重新处理', async () => {
  vi.mocked(api.getMigrationProgress)
    .mockResolvedValueOnce(status('QUEUED'))
    .mockResolvedValue(status('DRAFT'));
  vi.mocked(api.retryMigrationItem)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(status('DONE'));
  const host = mount();
  await vi.waitFor(() => expect(host.textContent).toContain('排队 1 件'));
  await vi.waitFor(() => expect(host.textContent).toContain('主图下载失败'), {
    timeout: 5000,
  });
  expect(host.textContent).toContain('待人工处理 1 件');
  button('编辑草稿').click();
  expect(edit).toHaveBeenCalledWith('P1');
  button('重新处理').click();
  await vi.waitFor(() =>
    expect(host.textContent).toContain('批量处理请求失败'),
  );
  button('重新处理').click();
  await vi.waitFor(() => expect(host.textContent).toContain('商品 #123'));
  expect(api.retryMigrationItem).toHaveBeenCalledWith('batch', 'P1');
  expect(host.textContent).toContain('已创建 1 件');
  expect(button('重新处理')).toBeUndefined();
  expect(host.textContent).not.toContain('上架');
});

it('只有导入权限时，进度请求失败仍可手动刷新并补资料', async () => {
  vi.mocked(api.getMigrationProgress)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(status('DRAFT'));
  const host = mount(false);
  await vi.waitFor(() =>
    expect(host.textContent).toContain('批量创建数据加载失败'),
  );
  button('刷新进度').click();
  await vi.waitFor(() => expect(host.textContent).toContain('主图下载失败'));
  expect(button('重新处理')).toBeUndefined();
  button('编辑草稿').click();
  expect(edit).toHaveBeenCalledWith('P1');
});
