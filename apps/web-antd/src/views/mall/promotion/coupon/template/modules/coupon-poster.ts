import type { MallCouponTemplateApi } from '#/api/mall/promotion/coupon/couponTemplate';
import type { CouponPromotionPosterProduct } from '#/api/mall/promotion/coupon/promotion';

import {
  CouponTemplateValidityTypeEnum,
  PromotionDiscountTypeEnum,
} from '@vben/constants';
import { fenToYuan, formatDate } from '@vben/utils';

import {
  canvasToPngBlob,
  loadBrowserImage,
} from '#/views/mall/product/spu/promotion-renderer';

import backgroundUrl from './assets/coupon-poster-background.png';

export type CouponPosterProduct = Pick<
  CouponPromotionPosterProduct,
  'name' | 'picUrl'
>;

type PosterTemplate = Pick<
  MallCouponTemplateApi.CouponTemplate,
  | 'couponType'
  | 'discountPercent'
  | 'discountPrice'
  | 'discountType'
  | 'fixedEndTerm'
  | 'fixedStartTerm'
  | 'usePrice'
  | 'validEndTime'
  | 'validityType'
  | 'validStartTime'
>;

const FONT = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
const PRODUCT_X = [161, 424, 686];
const PRODUCT_Y = 796;
const PRODUCT_SIZE = 233;

function formatAmount(fen: number) {
  return fenToYuan(fen).replace(/(\.\d*?[1-9])0+$|\.0+$/, '$1');
}

function formatValidity(template: PosterTemplate) {
  if (template.validityType === CouponTemplateValidityTypeEnum.DATE.type) {
    return `${formatDate(template.validStartTime)} 至 ${formatDate(template.validEndTime)}`;
  }
  const start = template.fixedStartTerm;
  const duration = template.fixedEndTerm;
  if (start > 0) return `领券${start}天后起${duration}天内可用`;
  return `领券当日起${duration}天内可用`;
}

function drawOffer(ctx: CanvasRenderingContext2D, template: PosterTemplate) {
  ctx.fillStyle = '#e60000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  if (template.couponType === 2) {
    ctx.font = `500 80px ${FONT}`;
    ctx.fillText('商品兑换券', 540, 568, 560);
  } else {
    const isAmount =
      template.discountType === PromotionDiscountTypeEnum.PRICE.type;
    const value = isAmount
      ? formatAmount(template.discountPrice)
      : String(Number(template.discountPercent) / 10);
    const unit = isAmount ? '元' : '折';
    let valueFontSize = 124;
    ctx.font = `500 ${valueFontSize}px ${FONT}`;
    const maxValueWidth = 510;
    if (ctx.measureText(value).width > maxValueWidth) {
      valueFontSize *= maxValueWidth / ctx.measureText(value).width;
      ctx.font = `500 ${valueFontSize}px ${FONT}`;
    }
    const valueFont = ctx.font;
    const valueWidth = ctx.measureText(value).width;
    ctx.font = `38px ${FONT}`;
    const unitWidth = ctx.measureText(unit).width;
    const left = 540 - (valueWidth + unitWidth + 4) / 2;
    ctx.textAlign = 'left';
    ctx.font = valueFont;
    ctx.fillText(value, left, 568);
    ctx.font = `38px ${FONT}`;
    ctx.fillText(unit, left + valueWidth + 4, 568);
  }
  ctx.textAlign = 'center';
  ctx.font = `46px ${FONT}`;
  ctx.fillText(
    template.usePrice
      ? `满${formatAmount(template.usePrice)}元可用`
      : '无门槛可用',
    540,
    638,
    550,
  );
  ctx.fillStyle = '#d0d0d0';
  ctx.font = `32px ${FONT}`;
  const validity = formatValidity(template);
  const validityWidth = Math.min(ctx.measureText(validity).width, 530);
  const gap = validityWidth / 2 + 12;
  ctx.strokeStyle = '#d0d0d0';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 4]);
  ctx.beginPath();
  ctx.moveTo(161, 722);
  ctx.lineTo(540 - gap, 722);
  ctx.moveTo(540 + gap, 722);
  ctx.lineTo(919, 722);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillText(validity, 540, 735, 530);
}

function drawProduct(
  ctx: CanvasRenderingContext2D,
  product: CouponPosterProduct,
  image: HTMLImageElement | undefined,
  x: number,
) {
  if (image) {
    const square = Math.min(image.naturalWidth, image.naturalHeight);
    ctx.drawImage(
      image,
      (image.naturalWidth - square) / 2,
      (image.naturalHeight - square) / 2,
      square,
      square,
      x,
      PRODUCT_Y,
      PRODUCT_SIZE,
      PRODUCT_SIZE,
    );
    return;
  }
  ctx.fillStyle = '#faf4ec';
  ctx.fillRect(x, PRODUCT_Y, PRODUCT_SIZE, PRODUCT_SIZE);
  ctx.fillStyle = '#775e46';
  ctx.font = `22px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    product.name || '暂无商品图片',
    x + PRODUCT_SIZE / 2,
    PRODUCT_Y + PRODUCT_SIZE / 2,
    205,
  );
}

export async function renderCouponPoster(
  template: PosterTemplate,
  qrUrl: string,
  products: CouponPosterProduct[],
) {
  const shownProducts = products.slice(0, PRODUCT_X.length);
  const [background, qr, productImages] = await Promise.all([
    loadBrowserImage(backgroundUrl),
    loadBrowserImage(qrUrl),
    Promise.all(
      shownProducts.map((product) =>
        product.picUrl
          ? loadBrowserImage(product.picUrl).catch(() => undefined)
          : undefined,
      ),
    ),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1500;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('当前浏览器不支持生成海报');

  ctx.drawImage(background, 0, 0, canvas.width, canvas.height);
  drawOffer(ctx, template);
  shownProducts.forEach((product, index) => {
    drawProduct(ctx, product, productImages[index], PRODUCT_X[index]!);
  });
  ctx.save();
  ctx.beginPath();
  ctx.arc(540, 1244, 100, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(qr, 440, 1144, 200, 200);
  ctx.restore();
  return canvasToPngBlob(canvas);
}
