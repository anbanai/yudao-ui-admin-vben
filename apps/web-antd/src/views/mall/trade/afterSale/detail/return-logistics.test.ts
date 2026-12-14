import { h } from 'vue';

import { describe, expect, it } from 'vitest';
import { renderToString } from 'vue/server-renderer';

import ReturnLogistics from './return-logistics.vue';
import { formatShipmentTime } from './shipment-time';

describe('return logistics', () => {
  it('formats numeric and serialized pickup timestamps without exposing milliseconds', () => {
    const time = new Date(2026, 11, 15, 9).getTime();
    expect(formatShipmentTime(time)).toBe('2026-12-15 09:00');
    expect(formatShipmentTime(String(time))).toBe('2026-12-15 09:00');
    expect(formatShipmentTime(undefined)).toBe('-');
  });

  it('shows a manual waybill without a pickup booking', async () => {
    const html = await renderToString(
      h(ReturnLogistics, {
        carrier: '顺丰速运',
        logisticsNo: 'SF123456',
      }),
    );
    expect(html).toContain('顺丰速运');
    expect(html).toContain('SF123456');
  });

  it('renders carrier events with their times and locations', async () => {
    const html = await renderToString(
      h(ReturnLogistics, {
        traces: [
          {
            description: '已签收',
            location: '杭州',
            occurredTime: '2026-12-09 14:35',
          },
        ],
      }),
    );
    expect(html).toContain('已签收');
    expect(html).toContain('杭州');
    expect(html).toContain('2026-12-09 14:35');
  });
});
