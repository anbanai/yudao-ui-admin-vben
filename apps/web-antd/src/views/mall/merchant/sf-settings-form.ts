import type { MerchantWorkbenchApi } from '#/api/merchant/workbench';

export function createDelegationForm(config: MerchantWorkbenchApi.SfConfig) {
  return {
    delegateEnabled: config.delegateEnabled ?? false,
    monthlyCard: '',
    senderName: config.senderName ?? '',
    senderPhone: config.senderPhone ?? '',
    senderProvince: config.senderProvince ?? '',
    senderCity: config.senderCity ?? '',
    senderDistrict: config.senderDistrict ?? '',
    senderAddress: config.senderAddress ?? '',
  };
}

export function delegationPayload(
  form: ReturnType<typeof createDelegationForm>,
): MerchantWorkbenchApi.SfConfigUpdate {
  if (!form.delegateEnabled) return { delegateEnabled: false };
  const { monthlyCard, ...settings } = form;
  return {
    ...settings,
    ...(monthlyCard.trim() ? { monthlyCard: monthlyCard.trim() } : {}),
    senderName: form.senderName.trim(),
    senderPhone: form.senderPhone.trim(),
    senderProvince: form.senderProvince.trim(),
    senderCity: form.senderCity.trim(),
    senderDistrict: form.senderDistrict.trim(),
    senderAddress: form.senderAddress.trim(),
  };
}
