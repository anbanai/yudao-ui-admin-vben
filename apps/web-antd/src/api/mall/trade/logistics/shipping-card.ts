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

export interface ShippingCard extends ShippingCardAddress {
  id: number;
  merchantId: number;
  name: string;
  maskedMonthlyCard: string;
  shippingDetailsComplete?: boolean;
  defaultDeviceId?: number;
  status: 'PENDING' | 'VERIFIED';
  verificationMessage?: string;
}

export interface CreateShippingCard extends ShippingCardAddress {
  name: string;
  monthlyCard: string;
  defaultDeviceId?: number;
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

export function confirmMerchantShippingCard(id: number) {
  return merchantRequestClient.put<ShippingCard>(
    `${merchantBase}/confirm`,
    undefined,
    { params: { id } },
  );
}

export function confirmShippingCard(merchantId: number, id: number) {
  return requestClient.put<ShippingCard>(`${adminBase}/confirm`, undefined, {
    params: { merchantId, id },
  });
}

export function getMerchantPrintDevices() {
  return merchantRequestClient.get<MallSfLogisticsApi.Device[]>(
    '/trade/merchant/logistics/sf/devices',
  );
}
