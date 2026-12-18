import type { MallSfLogisticsApi } from './sf';

import { merchantRequestClient, requestClient } from '#/api/request';

export interface ShippingCardAddress {
  senderName: string;
  senderPhone: string;
  senderProvince: string;
  senderCity: string;
  senderDistrict?: string;
  senderAddress: string;
}

export interface ShippingCard
  extends
    Partial<ShippingCardDefaults>,
    Partial<ShippingCardReturnSettings>,
    ShippingCardAddress {
  id: number;
  merchantId: number;
  name: string;
  maskedMonthlyCard: string;
  serviceCode: string;
  shippingDetailsComplete?: boolean;
  supportedPaperSpecs?: string[];
}

export interface ShippingCardSettings extends ShippingCardAddress {
  defaults?: ShippingCardDefaults;
  name: string;
  returns?: ShippingCardReturnSettings;
  serviceCode: string;
}

export interface CreateShippingCard extends ShippingCardSettings {
  monthlyCard: string;
}

const merchantBase = '/trade/merchant/logistics/shipping-card';
const adminBase = '/trade/logistics/shipping-card';

export function getMerchantShippingCards() {
  return merchantRequestClient.get<ShippingCard[]>(`${merchantBase}/list`);
}

export function getMerchantShippingCardOptions() {
  return merchantRequestClient.get<ShippingCardOptions>(
    `${merchantBase}/options`,
  );
}

export function getShippingCards(merchantId: number) {
  return requestClient.get<ShippingCard[]>(`${adminBase}/list`, {
    params: { merchantId },
  });
}

export function createMerchantShippingCard(data: CreateShippingCard) {
  return merchantRequestClient.post<ShippingCard>(
    `${merchantBase}/create`,
    data,
  );
}

export function updateMerchantShippingCard(
  id: number,
  data: ShippingCardSettings,
) {
  return merchantRequestClient.put<ShippingCard>(
    `${merchantBase}/update`,
    data,
    { params: { id } },
  );
}

export function getMerchantPrintDevices() {
  return merchantRequestClient.get<MallSfLogisticsApi.Device[]>(
    '/trade/merchant/logistics/sf/devices',
  );
}

export interface ShippingCardDefaults {
  defaultWeightKg: number;
  dpi?: number;
  paperHeightMm?: number;
  paperWidthMm?: number;
}

export interface ShippingCardOptions extends Partial<ShippingCardDefaults> {
  supportedPaperSpecs?: string[];
}

export interface ShippingCardReturnSettings {
  returnAddress?: string;
  returnCity?: string;
  returnDistrict?: string;
  returnName?: string;
  returnPhone?: string;
  returnProvince?: string;
  returnSameAsSender: boolean;
  returnServiceCode: string;
}
