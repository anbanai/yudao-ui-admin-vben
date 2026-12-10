import type { MallCouponTemplateApi } from '#/api/mall/promotion/coupon/couponTemplate';

import { fenToYuan } from '@vben/utils';

import {
  canvasToPngBlob,
  loadBrowserImage,
  wrapCanvasText,
} from '#/views/mall/product/spu/promotion-renderer';

type PosterTemplate = Pick<
  MallCouponTemplateApi.CouponTemplate,
  | 'couponType'
  | 'discountPercent'
  | 'discountPrice'
  | 'discountType'
  | 'name'
  | 'usePrice'
>;

export async function renderCouponPoster(
  template: PosterTemplate,
  qrUrl: string,
) {
  const code = await loadBrowserImage(qrUrl);
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 760;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('当前浏览器不支持生成海报');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 600, 760);
  ctx.fillStyle = '#155c45';
  ctx.fillRect(0, 0, 600, 112);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 36px sans-serif';
  ctx.fillText('好茶引力', 42, 72);
  ctx.fillStyle = '#202a26';
  ctx.font = 'bold 38px sans-serif';
  wrapCanvasText(template.name, 516, 2, (text) =>
    ctx.measureText(text),
  ).forEach((line, i) => ctx.fillText(line, 42, 185 + i * 50));
  let offer = '商品兑换券';
  if (template.couponType !== 2) {
    offer =
      template.discountType === 1
        ? `减 ¥${fenToYuan(template.discountPrice)}`
        : `${Number(template.discountPercent) / 10} 折`;
  }
  ctx.font = 'bold 46px sans-serif';
  ctx.fillStyle = '#155c45';
  ctx.fillText(offer, 42, 315);
  ctx.font = '24px sans-serif';
  ctx.fillStyle = '#38453e';
  ctx.fillText(
    template.usePrice
      ? `满 ¥${fenToYuan(template.usePrice)} 可用`
      : '无最低消费金额',
    42,
    365,
  );
  ctx.drawImage(code, 160, 406, 280, 280);
  ctx.textAlign = 'center';
  ctx.fillText('微信扫码查看领取条件', 300, 724);
  return canvasToPngBlob(canvas);
}
