import { describe, expect, it } from 'vitest';

import { validateMerchantApplicationInfo } from './application-validation';

describe('validateMerchantApplicationInfo', () => {
  const validApplication = {
    name: '示例商家',
    storeName: '示例店铺',
    companyName: '示例有限公司',
    creditCode: '91350100M000100Y43',
    legalPerson: '张三',
    contactName: '李四',
    contactMobile: '13800000000',
  };

  it('rejects an invalid contact mobile number', () => {
    expect(
      validateMerchantApplicationInfo({
        ...validApplication,
        contactMobile: '12345',
      }),
    ).toBe('联系电话格式不正确，请填写 11 位大陆手机号');
  });

  it('rejects punctuation in the mobile number prefix', () => {
    expect(
      validateMerchantApplicationInfo({
        ...validApplication,
        contactMobile: '14,12345678',
      }),
    ).toBe('联系电话格式不正确，请填写 11 位大陆手机号');
  });

  it('identifies the missing required field', () => {
    expect(
      validateMerchantApplicationInfo({ ...validApplication, storeName: ' ' }),
    ).toBe('请填写店铺名称');
  });

  it('rejects an invalid unified social credit code format', () => {
    expect(
      validateMerchantApplicationInfo({
        ...validApplication,
        creditCode: 'bad-code',
      }),
    ).toBe('统一社会信用代码格式不正确，请填写 18 位有效字符');
  });

  it('rejects a unified social credit code with an invalid check character', () => {
    expect(
      validateMerchantApplicationInfo({
        ...validApplication,
        creditCode: '91350100M000100Y44',
      }),
    ).toBe('统一社会信用代码校验位不正确');
  });

  it('rejects fields longer than the API limits', () => {
    expect(
      validateMerchantApplicationInfo({
        ...validApplication,
        name: '商'.repeat(101),
      }),
    ).toBe('商家名称不能超过 100 个字符');
  });

  it('accepts a complete application with a valid mobile and credit code', () => {
    expect(validateMerchantApplicationInfo(validApplication)).toBeUndefined();
  });
});
