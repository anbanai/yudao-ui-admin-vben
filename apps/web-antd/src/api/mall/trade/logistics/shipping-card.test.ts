import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as shippingCards from './shipping-card';

const clients = vi.hoisted(() => ({
  merchant: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
  admin: { get: vi.fn() },
}));

vi.mock('#/api/request', () => ({
  merchantRequestClient: clients.merchant,
  requestClient: clients.admin,
}));

describe('shipping card API', () => {
  beforeEach(() => vi.clearAllMocks());

  it('preserves merchant and admin card listing and merchant workstations', async () => {
    await shippingCards.getMerchantShippingCards();
    await shippingCards.getShippingCards(7);
    await shippingCards.getMerchantPrintDevices();

    expect(clients.merchant.get).toHaveBeenCalledWith(
      '/trade/merchant/logistics/shipping-card/list',
    );
    expect(clients.admin.get).toHaveBeenCalledWith(
      '/trade/logistics/shipping-card/list',
      { params: { merchantId: 7 } },
    );
    expect(clients.merchant.get).toHaveBeenCalledWith(
      '/trade/merchant/logistics/sf/devices',
    );
  });

  it('preserves card creation and editing without authorization requests', async () => {
    const address = {
      name: '杭州仓',
      senderName: '陈',
      senderPhone: '13800138000',
      senderProvince: '浙江省',
      senderCity: '杭州市',
      senderDistrict: '余杭区',
      senderAddress: '文一路',
      defaultDeviceId: 5,
    };
    const create = { ...address, monthlyCard: '1234567890' };
    await shippingCards.createMerchantShippingCard(create);
    await shippingCards.updateMerchantShippingCard(2, address);

    expect(clients.merchant.post).toHaveBeenCalledExactlyOnceWith(
      '/trade/merchant/logistics/shipping-card/create',
      create,
    );
    expect(clients.merchant.put).toHaveBeenCalledExactlyOnceWith(
      '/trade/merchant/logistics/shipping-card/update',
      address,
      { params: { id: 2 } },
    );
  });
});
