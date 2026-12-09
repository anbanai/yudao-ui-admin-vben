export interface MerchantApplicationInfo {
  name?: string;
  storeName?: string;
  companyName?: string;
  creditCode?: string;
  legalPerson?: string;
  contactName?: string;
  contactMobile?: string;
}

export function validateMerchantApplicationInfo(
  application: MerchantApplicationInfo,
): string | undefined {
  const requiredFields: [keyof MerchantApplicationInfo, string][] = [
    ['name', '商家名称'],
    ['storeName', '店铺名称'],
    ['companyName', '企业主体'],
    ['creditCode', '统一社会信用代码'],
    ['legalPerson', '法人代表'],
    ['contactName', '联系人'],
    ['contactMobile', '联系电话'],
  ];
  const missingField = requiredFields.find(
    ([field]) => !application[field]?.trim(),
  );
  if (missingField) {
    return `请填写${missingField[1]}`;
  }

  const maxLengths: [keyof MerchantApplicationInfo, string, number][] = [
    ['name', '商家名称', 100],
    ['storeName', '店铺名称', 100],
    ['companyName', '企业主体', 200],
    ['creditCode', '统一社会信用代码', 64],
    ['legalPerson', '法人代表', 100],
    ['contactName', '联系人', 100],
    ['contactMobile', '联系电话', 32],
  ];
  const oversizedField = maxLengths.find(
    ([field, , maxLength]) => (application[field]?.length ?? 0) > maxLength,
  );
  if (oversizedField) {
    return `${oversizedField[1]}不能超过 ${oversizedField[2]} 个字符`;
  }

  const mobilePattern =
    /^(?:(?:\+|00)86)?1(?:3\d|4[014-9]|5[0-35-9]|6[25-7]|7[0-8]|8\d|9[0-35-9])\d{8}$/;
  if (!mobilePattern.test(application.contactMobile!.trim())) {
    return '联系电话格式不正确，请填写 11 位大陆手机号';
  }

  const creditCode = application.creditCode!.trim().toUpperCase();
  if (!/^[0-9A-HJ-NPQRTUWXY]{18}$/.test(creditCode)) {
    return '统一社会信用代码格式不正确，请填写 18 位有效字符';
  }
  const alphabet = '0123456789ABCDEFGHJKLMNPQRTUWXY';
  const weights = [
    1, 3, 9, 27, 19, 26, 16, 17, 20, 29, 25, 13, 8, 24, 10, 30, 28,
  ];
  const weightedSum = weights.reduce(
    (sum, weight, index) => sum + alphabet.indexOf(creditCode[index]!) * weight,
    0,
  );
  const checkCharacter = alphabet[(31 - (weightedSum % 31)) % 31];
  if (creditCode[17] !== checkCharacter) {
    return '统一社会信用代码校验位不正确';
  }
}
