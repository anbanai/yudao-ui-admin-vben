import { afterEach, expect, it, vi } from 'vitest';

import { loadBrowserImage } from '#/views/mall/product/spu/promotion-renderer';

import { renderCouponPoster } from './coupon-poster';

vi.mock(
  '#/views/mall/product/spu/promotion-renderer',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('#/views/mall/product/spu/promotion-renderer')
    >()),
    loadBrowserImage: vi.fn(),
  }),
);

afterEach(() => vi.restoreAllMocks());

const template = {
  couponType: 1,
  discountPrice: 550,
  discountType: 1,
  name: '春茶礼券',
  usePrice: 1250,
};
const qrUrl = 'data:image/png;base64,cXI=';

it.each([
  [{}, '减 ¥5.50', '满 ¥12.50 可用'],
  [{ discountPercent: 85, discountType: 2 }, '8.5 折', '满 ¥12.50 可用'],
  [{ couponType: 2, usePrice: 0 }, '商品兑换券', '无最低消费金额'],
] as const)(
  '按券模板 %j 生成带小程序码的 PNG',
  async (fields, offer, threshold) => {
    const code = new Image();
    vi.mocked(loadBrowserImage).mockResolvedValue(code);
    const ctx = {
      drawImage: vi.fn(),
      fillRect: vi.fn(),
      fillText: vi.fn(),
      measureText: (line: string) => ({ width: line.length * 30 }),
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      ctx as unknown as CanvasRenderingContext2D,
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
      (callback, type) => {
        callback(new Blob(['poster'], { type }));
      },
    );
    const blob = await renderCouponPoster({ ...template, ...fields }, qrUrl);
    expect(blob.type).toBe('image/png');
    expect(loadBrowserImage).toHaveBeenCalledWith(qrUrl);
    expect(ctx.drawImage).toHaveBeenCalledWith(code, 160, 406, 280, 280);
    expect(ctx.fillText.mock.calls.map(([text]) => text)).toEqual(
      expect.arrayContaining([template.name, offer, threshold]),
    );
  },
);

it('小程序码加载失败时停止导出', async () => {
  vi.mocked(loadBrowserImage).mockRejectedValue(new Error('图片加载失败'));
  const exportPng = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob');
  await expect(renderCouponPoster(template, qrUrl)).rejects.toThrow(
    '图片加载失败',
  );
  expect(exportPng).not.toHaveBeenCalled();
});
