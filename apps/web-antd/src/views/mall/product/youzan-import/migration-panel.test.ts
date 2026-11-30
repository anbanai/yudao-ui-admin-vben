import type {
  MigrationItem,
  MigrationProgress,
} from '#/api/mall/product/youzan-import';

import { createApp, h, nextTick } from 'vue';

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
vi.mock('#/components/upload/image-upload.vue', () => ({
  default: (props: { 'onUpdate:value': (value: string) => void }) =>
    h(
      'button',
      {
        type: 'button',
        onClick: () => props['onUpdate:value']('/category.jpg'),
      },
      '上传分类图',
    ),
}));

const merchantId = '9007199254740993';
const idle: MigrationProgress = {
  started: false,
  items: [],
  options: null,
  merchantId: null,
};
function status(state: MigrationItem['status']): MigrationProgress {
  return {
    ...idle,
    started: true,
    merchantId,
    items: [
      {
        product: 'P1',
        name: '茶叶',
        status: state,
        imageCount: 2,
        spuId: state === 'DONE' ? '123' : null,
        issues: state === 'DRAFT' ? ['主图下载失败'] : [],
      },
    ],
  };
}
const edit = vi.fn();
let app: ReturnType<typeof createApp>;
function mount(canCreate = true) {
  const host = document.createElement('div');
  document.body.append(host);
  app = createApp(MigrationPanel, {
    batchId: 'batch',
    eligible: true,
    canCreate,
    disabled: false,
    onEdit: edit,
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
  await vi.waitFor(() => expect(document.querySelector(id)).not.toBeNull());
  const select = document.querySelector(id)!.closest('.ant-select')!;
  select
    .querySelector('.ant-select-selector')!
    .dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  const findOption = () =>
    [...document.querySelectorAll<HTMLElement>('.ant-select-item-option')].find(
      (item) => item.textContent === label,
    );
  await vi.waitFor(() => expect(findOption()).toBeDefined());
  findOption()!.click();
  await nextTick();
}
afterEach(() => {
  app?.unmount();
  document.body.replaceChildren();
  vi.resetAllMocks();
});

it('要求选择冲突分类和快递模板，提交所选配置与分类图片', async () => {
  vi.mocked(api.getMigrationProgress).mockResolvedValue(idle);
  vi.mocked(api.getMigrationPreview).mockResolvedValue({
    categories: [{ id: 7, name: '茶', parentId: 0 }],
    paths: [
      { path: '饮品/茶', name: '茶', action: 'CHOOSE', candidates: [7] },
      { path: '礼盒', name: '礼盒', action: 'CREATE', candidates: [] },
    ],
    disabledGroups: ['旧分组'],
  });
  vi.mocked(api.getAuthorizedYouzanProductMerchants).mockResolvedValue([
    { id: merchantId, name: '茶铺' },
  ]);
  vi.mocked(getSimpleBrandList).mockResolvedValue([
    { id: 2, name: '茶品牌', picUrl: '', status: 0 },
  ]);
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
  await vi.waitFor(() => expect(host.textContent).toContain('旧分组'));
  const start = button('开始迁移为下架商品');
  expect(start.disabled).toBe(true);
  await select('#migration-merchant', '茶铺');
  expect(getSimpleBrandList).toHaveBeenCalledWith({ merchantId });
  await select('#migration-brand', '茶品牌');
  host.querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
  await select('#migration-template', '快递模板');
  expect(start.disabled).toBe(true);
  await select('[aria-label="目标分类 饮品/茶"]', '茶（#7）');
  button('上传分类图').click();
  await vi.waitFor(() => expect(start.disabled).toBe(false));
  start.click();
  await vi.waitFor(() =>
    expect(api.startMigration).toHaveBeenCalledWith('batch', {
      merchantId,
      brandId: 2,
      deliveryTypes: [1],
      deliveryTemplateId: 22,
      categoryOverrides: { '饮品/茶': 7 },
      categoryPictures: { 礼盒: '/category.jpg' },
    }),
  );
  await vi.waitFor(() => expect(host.textContent).toContain('迁移中 1 件'));
});

it('轮询后展示逐件异常，支持人工编辑以及请求失败后重新迁移', async () => {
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
  button('重试迁移').click();
  await vi.waitFor(() => expect(host.textContent).toContain('迁移请求失败'));
  button('重试迁移').click();
  await vi.waitFor(() => expect(host.textContent).toContain('商品 #123'));
  expect(api.retryMigrationItem).toHaveBeenCalledWith('batch', 'P1');
  expect(host.textContent).toContain('已建档 1 件');
  expect(button('重试迁移')).toBeUndefined();
  expect(host.textContent).not.toContain('上架');
});

it('只有导入权限时，进度请求失败仍可手动刷新并补资料', async () => {
  vi.mocked(api.getMigrationProgress)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(status('DRAFT'));
  const host = mount(false);
  await vi.waitFor(() =>
    expect(host.textContent).toContain('迁移数据加载失败'),
  );
  button('刷新进度').click();
  await vi.waitFor(() => expect(host.textContent).toContain('主图下载失败'));
  expect(button('重试迁移')).toBeUndefined();
  button('编辑草稿').click();
  expect(edit).toHaveBeenCalledWith('P1');
});
