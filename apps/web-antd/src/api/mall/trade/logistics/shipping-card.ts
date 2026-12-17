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
  shippingDetailsComplete?: boolean;
  supportedPaperSpecs?: string[];
}

export interface CreateShippingCard extends ShippingCardAddress {
  name: string;
  monthlyCard: string;
}

const merchantBase = '/trade/merchant/logistics/shipping-card';
const adminBase = '/trade/logistics/shipping-card';

export function getMerchantShippingCards() {
  return merchantRequestClient.get<ShippingCard[]>(`${merchantBase}/list`);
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
  data: Omit<CreateShippingCard, 'monthlyCard'>,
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

export interface ShippingCardReturnSettings {
  returnAddress?: string;
  returnCity?: string;
  returnDistrict?: string;
  returnName?: string;
  returnPhone?: string;
  returnProvince?: string;
  returnSameAsSender: boolean;
}

export function updateShippingCardDefaults(
  id: number,
  data: ShippingCardDefaults,
) {
  return merchantRequestClient.put<boolean>(`${merchantBase}/defaults`, data, {
    params: { id },
  });
}

export function updateShippingCardReturns(
  id: number,
  data: ShippingCardReturnSettings,
) {
  return merchantRequestClient.put<boolean>(`${merchantBase}/returns`, data, {
    params: { id },
  });
}
