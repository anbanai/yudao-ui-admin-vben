import { expect, it, vi } from 'vitest';

import * as api from './index';

const client = vi.hoisted(() => ({
  delete: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
}));

vi.mock('#/api/request', () => ({ requestClient: client }));

it('saves a batch under one parcel and corrects only the chosen reshipment', async () => {
  const item = { logisticsId: 5, logisticsNo: 'SF-1' };
  const batch = {
    items: [item, { logisticsId: 7, logisticsNo: 'A2' }],
    orderId: 12,
    subOrderId: 30,
  };
  await api.createReshipments(batch);
  expect(client.post).toHaveBeenCalledExactlyOnceWith(
    '/trade/order/reshipment/create',
    batch,
  );
  const change = { id: 56, item, orderId: 12 };
  await api.updateReshipment(change);
  expect(client.put).toHaveBeenCalledExactlyOnceWith(
    '/trade/order/reshipment/update',
    change,
  );
  await api.deleteReshipment(12, 56);
  expect(client.delete).toHaveBeenCalledExactlyOnceWith(
    '/trade/order/reshipment/delete',
    { params: { id: 56, orderId: 12 } },
  );
});
