import { describe, expect, it, vi } from 'vitest';

import { getSimpleBrandList } from '#/api/mall/product/brand';

import { useMerchantBrands } from './use-merchant-brands';

vi.mock('#/api/mall/product/brand', () => ({ getSimpleBrandList: vi.fn() }));

const tea = { id: 12, name: '茶', status: 0, picUrl: '' };
const cup = { ...tea, id: 13, name: '杯' };

describe('按商家选择品牌', () => {
  it('多个启用品牌保留原有效值，移除其他商家的值', async () => {
    const write = vi.fn(async () => {});
    const brands = useMerchantBrands(write);
    vi.mocked(getSimpleBrandList).mockResolvedValue([tea, cup]);
    await brands.load({ merchantId: 2, brandId: 13 });
    expect(write).not.toHaveBeenCalled();
    expect(brands.hasSelection({ merchantId: 2, brandId: 13 })).toBe(true);
    await brands.load({ merchantId: 2, brandId: 99 });
    expect(write).toHaveBeenCalledWith(undefined);
    expect(brands.hasSelection({ merchantId: 2, brandId: 99 })).toBe(false);
    expect(brands.options.value.map((option) => option.value)).toEqual([
      12, 13,
    ]);
  });

  it('旧请求晚返回时保留当前商家的选项和提交值', async () => {
    const write = vi.fn(async () => {});
    const brands = useMerchantBrands(write);
    let resolve!: (result: (typeof tea)[]) => void;
    vi.mocked(getSimpleBrandList)
      .mockImplementationOnce(
        () =>
          new Promise((r) => {
            resolve = r;
          }),
      )
      .mockResolvedValueOnce([cup]);
    const old = brands.load({ merchantId: 1 });
    expect(brands.blocked.value).toBe(true);
    await brands.load({ merchantId: 2 });
    resolve([tea]);
    await old;
    expect(write.mock.calls).toEqual([[13]]);
    expect(brands.hasSelection({ merchantId: 2, brandId: 13 })).toBe(true);
    expect(brands.hasSelection({ merchantId: 1, brandId: 13 })).toBe(false);
    expect(brands.options.value).toEqual([{ label: cup.name, value: cup.id }]);
  });
});
