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

  it('keeps the query action available before the first pickup event', async () => {
    const html = await renderToString(
      h(ReturnLogistics, {}, { extra: () => h('button', '查询退货轨迹') }),
    );
    expect(html).toContain('查询退货轨迹');
    expect(html).not.toContain('ant-timeline');
  });

  it('keeps each timestamp in the flow with the corresponding event', async () => {
    const description = '快件已派送至本人，如有疑问请联系快递员。'.repeat(6);
    const html = await renderToString(
      h(ReturnLogistics, {
        traces: [
          {
            description,
            location: '杭州',
            occurredTime: '2026-12-09 14:35',
          },
          { content: '派送中', operateTime: '2026-12-09 09:30' },
        ],
      }),
    );
    const host = document.createElement('div');
    host.innerHTML = html;
    const events = host.querySelectorAll('.ant-timeline-item-content');
    expect(events[0]?.textContent).toContain('2026-12-09 14:35');
    expect(events[0]?.textContent).toContain('杭州');
    expect(events[0]?.textContent).toContain(description);
    expect(events[1]?.textContent).toContain('2026-12-09 09:30');
    expect(events[1]?.textContent).toContain('派送中');
  });
});
