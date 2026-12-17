import type { MerchantWorkbenchApi } from '#/api/merchant/workbench';

import { SF_PAPER_SPEC_OPTIONS } from '../trade/logistics/sf/paper-spec';

export function createSettingsForm(config: MerchantWorkbenchApi.SfConfig) {
  const savedPaper = SF_PAPER_SPEC_OPTIONS.find(
    (spec) =>
      spec.heightMm === config.paperHeightMm &&
      spec.widthMm === config.paperWidthMm &&
      spec.dpi === config.dpi,
  );
  const hasSavedPaper =
    Number.isFinite(config.paperHeightMm) ||
    Number.isFinite(config.paperWidthMm);
  const paperOptions = SF_PAPER_SPEC_OPTIONS.filter((spec) =>
    config.supportedPaperSpecs.includes(spec.value),
  );
  return {
    supportedPaperSpecs: config.supportedPaperSpecs,
    hasUnavailableSavedPaper:
      hasSavedPaper && !paperOptions.some((spec) => spec === savedPaper),
    serviceCode: config.serviceCode ?? undefined,
    returnServiceCode:
      config.returnServiceCode ?? (config.serviceCode === '1' ? '1' : '2'),
    defaultWeightKg: config.defaultWeightKg ?? 1,
    paperSpec: hasSavedPaper ? savedPaper?.value : paperOptions[0]?.value,
    returnSameAsSender: config.returnSameAsSender ?? true,
    returnName: config.returnName ?? '',
    returnPhone: config.returnPhone ?? '',
    returnProvince: config.returnProvince ?? '',
    returnCity: config.returnCity ?? '',
    returnDistrict: config.returnDistrict ?? '',
    returnAddress: config.returnAddress ?? '',
  };
}

export function settingsPayload(
  form: ReturnType<typeof createSettingsForm>,
): MerchantWorkbenchApi.SfConfigUpdate {
  const {
    paperSpec,
    supportedPaperSpecs,
    hasUnavailableSavedPaper: _hasUnavailableSavedPaper,
    returnName,
    returnPhone,
    returnProvince,
    returnCity,
    returnDistrict,
    returnAddress,
    ...settings
  } = form;
  const paper = SF_PAPER_SPEC_OPTIONS.find(
    (spec) =>
      spec.value === paperSpec && supportedPaperSpecs.includes(spec.value),
  );
  return {
    ...settings,
    paperWidthMm: paper?.widthMm,
    paperHeightMm: paper?.heightMm,
    dpi: paper?.dpi,
    ...(form.returnSameAsSender
      ? {}
      : {
          returnName: returnName.trim(),
          returnPhone: returnPhone.trim(),
          returnProvince: returnProvince.trim(),
          returnCity: returnCity.trim(),
          returnDistrict: returnDistrict.trim(),
          returnAddress: returnAddress.trim(),
        }),
  };
}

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
