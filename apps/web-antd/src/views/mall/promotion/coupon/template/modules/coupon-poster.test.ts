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

afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(loadBrowserImage).mockReset();
});

const template = {
  couponType: 1,
  discountPrice: 2000,
  discountType: 1,
  fixedEndTerm: 30,
  fixedStartTerm: 0,
  usePrice: 9900,
  validEndTime: new Date(2026, 11, 31),
  validStartTime: new Date(2026, 11, 1),
  validityType: 2,
};
const qrUrl = 'data:image/png;base64,cXI=';

function mockCanvas() {
  const ctx = {
    arc: vi.fn(),
    beginPath: vi.fn(),
    clip: vi.fn(),
    drawImage: vi.fn(),
    fillRect: vi.fn(),
    fillText: vi.fn(),
    lineTo: vi.fn(),
    measureText: (text: string) => ({ width: text.length * 30 }),
    moveTo: vi.fn(),
    restore: vi.fn(),
    save: vi.fn(),
    setLineDash: vi.fn(),
    stroke: vi.fn(),
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    ctx as unknown as CanvasRenderingContext2D,
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
    function (this: HTMLCanvasElement, callback, type) {
      expect([this.width, this.height]).toEqual([1080, 1500]);
      callback(new Blob(['poster'], { type }));
    },
  );
  return ctx;
}

it.each([
  [{}, ['20', '元', '满99元可用', '领券当日起30天内可用']],
  [
    { discountPercent: 85, discountType: 2, fixedStartTerm: 3, usePrice: 1250 },
    ['8.5', '折', '满12.5元可用', '领券3天后起30天内可用'],
  ],
  [
    { couponType: 2, usePrice: 0, validityType: 1 },
    ['商品兑换券', '无门槛可用', '2026-12-01 至 2026-12-31'],
  ],
] as const)('导出券模板 %j 的实际优惠与有效期', async (fields, text) => {
  const code = new Image();
  vi.mocked(loadBrowserImage).mockResolvedValue(code);
  const ctx = mockCanvas();
  const blob = await renderCouponPoster({ ...template, ...fields }, qrUrl, []);
  expect(blob.type).toBe('image/png');
  expect(loadBrowserImage).toHaveBeenCalledWith(qrUrl);
  expect(ctx.drawImage).toHaveBeenCalledWith(code, 440, 1144, 200, 200);
  expect(ctx.fillText.mock.calls.map(([value]) => value)).toEqual(text);
});

it('依次裁切商品主图，加载失败时保留该商品的位置', async () => {
  const cover = new Image();
  Object.defineProperties(cover, {
    naturalWidth: { value: 600 },
    naturalHeight: { value: 400 },
  });
  vi.mocked(loadBrowserImage).mockImplementation(async (url) => {
    if (url === 'missing.png') throw new Error('图片加载失败');
    return cover;
  });
  const ctx = mockCanvas();
  await renderCouponPoster(template, qrUrl, [
    { name: '第一款茶', picUrl: 'first.png' },
    { name: '第二款茶', picUrl: 'missing.png' },
    { name: '第三款茶', picUrl: 'third.png' },
    { name: '第四款茶', picUrl: 'fourth.png' },
  ]);
  expect(ctx.drawImage).toHaveBeenCalledWith(
    cover,
    100,
    0,
    400,
    400,
    161,
    796,
    233,
    233,
  );
  expect(ctx.fillRect).toHaveBeenCalledWith(424, 796, 233, 233);
  expect(ctx.drawImage).toHaveBeenCalledWith(
    cover,
    100,
    0,
    400,
    400,
    686,
    796,
    233,
    233,
  );
  expect(loadBrowserImage).not.toHaveBeenCalledWith('fourth.png');
});

it('小程序码加载失败时停止导出', async () => {
  vi.mocked(loadBrowserImage).mockImplementation(async (url) => {
    if (url === qrUrl) throw new Error('图片加载失败');
    return new Image();
  });
  const exportPng = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob');
  await expect(renderCouponPoster(template, qrUrl, [])).rejects.toThrow(
    '图片加载失败',
  );
  expect(exportPng).not.toHaveBeenCalled();
});
