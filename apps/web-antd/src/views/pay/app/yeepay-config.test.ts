import { describe, expect, it } from 'vitest';

import { PayChannelEnum } from '../../../../../../packages/constants/src/biz-pay-enum';
import {
  createYeepayChannelDefaults,
  createYeepayChannelFormSchema,
} from './yeepay-config';

describe('yeePay channel configuration', () => {
  it('defaults WeChat shipping management to off and accepts the verified YeePay field name', () => {
    const defaults = createYeepayChannelDefaults();
    expect(defaults.orderShippingManaged).toBe(false);
    expect(defaults.wechatTransactionIdField).toBeUndefined();

    const schema = createYeepayChannelFormSchema();
    expect(
      schema.find((field) => field.fieldName === 'config.orderShippingManaged')
        ?.component,
    ).toBe('Switch');
    expect(
      schema.find(
        (field) => field.fieldName === 'config.wechatTransactionIdField',
      )?.component,
    ).toBe('Input');
  });

  it('exposes the aggregate mini-program channel alongside other channels', () => {
    expect(PayChannelEnum.YEEPAY_WX_LITE).toEqual({
      code: 'yeepay_wx_lite',
      name: '易宝微信小程序聚合支付',
    });
  });

  it('provides platform-level fields and accepts credential source text', () => {
    const schema = createYeepayChannelFormSchema();
    const fieldNames = schema.map((field) => field.fieldName);

    expect(fieldNames).toEqual(
      expect.arrayContaining([
        'config.appKeyRef',
        'config.privateKeyRef',
        'config.publicKeyRef',
        'config.parentMerchantNo',
        'config.appId',
        'config.fundProcessType',
        'config.platformDivideProportion',
        'config.fullAmountDivideConfirmed',
        'config.feeBearerMode',
        'config.platformCertSerialNo',
        'config.connectTimeoutSeconds',
        'config.retryBackoffSeconds',
        'config.rateLimitPerSecond',
      ]),
    );
    expect(fieldNames).not.toContain('config.merchantNo');
    expect(fieldNames).not.toContain('config.privateKey');
    expect(fieldNames).not.toContain('config.collectionMerchantNo');
    expect(
      schema.find((field) => field.fieldName === 'config.appKeyRef')?.help,
    ).toContain('原文');
    expect(
      schema.find((field) => field.fieldName === 'config.privateKeyRef')?.help,
    ).toContain('原文');
    expect(
      schema.find((field) => field.fieldName === 'config.publicKeyRef')?.help,
    ).toContain('原文');
    expect(
      schema.find((field) => field.fieldName === 'config.privateKeyRef')
        ?.component,
    ).toBe('Textarea');
    expect(
      schema.find((field) => field.fieldName === 'config.appId')?.help,
    ).toContain('仅配置平台商');
    expect(
      schema.find(
        (field) => field.fieldName === 'config.platformDivideProportion',
      )?.componentProps,
    ).toMatchObject({ min: 0.01, max: 100, precision: 2 });
  });

  it('uses safe production defaults and only shows conditional fields when relevant', () => {
    const defaults = createYeepayChannelDefaults();
    expect(defaults).toMatchObject({
      sdkEnv: 'prod',
      fundProcessType: 'DELAY_SETTLE',
      platformDivideProportion: 1,
      maxDivideRecipients: 5,
      fullAmountDivideConfirmed: false,
      connectTimeoutSeconds: 5,
      retryBackoffSeconds: 3,
      rateLimitPerSecond: 20,
    });

    const schema = createYeepayChannelFormSchema();
    const promotionField = schema.find(
      (field) => field.fieldName === 'config.feeSubsidyPromotionNo',
    );
    const certSerialField = schema.find(
      (field) => field.fieldName === 'config.platformCertSerialNo',
    );
    const promotionResolve = promotionField?.dependencies?.resolve;
    const certResolve = certSerialField?.dependencies?.resolve;
    const dependencyContext = (config: Record<string, string>) =>
      ({ values: { config } }) as unknown as Parameters<
        NonNullable<typeof promotionResolve>
      >[0];

    expect(
      promotionResolve?.(
        dependencyContext({ feeBearerMode: 'PLATFORM_FEE_ACCOUNT' }),
      ),
    ).toEqual({
      show: false,
    });
    expect(
      promotionResolve?.(
        dependencyContext({ feeBearerMode: 'FULL_SUBSIDY_PROMOTION' }),
      ),
    ).toEqual({
      show: true,
    });
    expect(
      certResolve?.(dependencyContext({ signingCertType: 'RSA2048' })),
    ).toEqual({
      show: false,
    });
    expect(
      certResolve?.(dependencyContext({ signingCertType: 'SM2' })),
    ).toEqual({
      show: true,
    });
  });
});
