import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const appRoot = existsSync(
  resolve(process.cwd(), 'src/views/mall/trade/order/index.vue'),
)
  ? process.cwd()
  : resolve(process.cwd(), 'apps/web-antd');
const source = readFileSync(
  resolve(appRoot, 'src/views/mall/trade/order/index.vue'),
  'utf8',
);
const detailSource = readFileSync(
  resolve(appRoot, 'src/views/mall/trade/order/detail/index.vue'),
  'utf8',
);
const reprintActionSource = readFileSync(
  resolve(appRoot, 'src/views/mall/trade/order/reprint-action.ts'),
  'utf8',
);

describe('trade order page layout', () => {
  it('keeps group progress beside the order status in the fixed-height row', () => {
    const statusSlot = source
      .split('<template #order_status="{ row }">')[1]
      ?.split('</template>')[0];
    expect(statusSlot).toContain(
      'inline-flex items-center gap-1 whitespace-nowrap',
    );
    expect(statusSlot).toContain(
      'row.type === 3 && combinationStatusLabel(row.combinationStatus)',
    );
    expect(statusSlot).toContain('<DictTag');
  });

  it('uses the page content height for the order table', () => {
    expect(source).toMatch(
      /<Page\s+auto-content-height\s+content-class="flex flex-col overflow-hidden"\s*>/,
    );
    expect(source).toContain(
      '<Grid class="min-h-0 flex-1" table-title="订单列表">',
    );
    expect(source).not.toContain('<SummaryCard');
    expect(source).not.toContain('getOrderSummary');
  });

  it('routes single-order SF printing through automatic fulfillment processing', () => {
    expect(source).toMatch(
      /sfBatchDeliveryFormModalApi\s*\.setData\(\{\s*orders:\s*\[await getOrder\(row\.id\)\],\s*fulfillmentFilter:\s*fulfillmentFilter\.value,?\s*\}\)\s*\.open\(\);/,
    );
    expect(source).not.toContain(
      "import SfDeliveryForm from './modules/sf-delivery-form.vue';",
    );
    expect(source).not.toContain('<SfDeliveryFormModal');
    expect(detailSource).toMatch(
      /sfBatchDeliveryFormModalApi\.setData\(\{ orders: \[order\.value\] \}\)\.open\(\);/,
    );
    expect(detailSource).not.toContain(
      "import SfDeliveryForm from '../modules/sf-delivery-form.vue';",
    );
  });

  it('provides a direct way to recover a lost SF label from a shipped order', () => {
    expect(source).toContain(
      "import { useOrderReprintAction } from './reprint-action';",
    );
    expect(detailSource).toContain(
      "import { useOrderReprintAction } from '../reprint-action';",
    );
    expect(source).toContain('reprintAction(row)');
    expect(detailSource).toContain('reprintAction(order)');
    expect(reprintActionSource).toContain("name: 'TradeSfLogisticsWaybills'");
    expect(reprintActionSource).toContain(
      'query: { orderId: String(order.id) }',
    );
    expect(reprintActionSource).toContain('order.sfWaybillAvailable === true');
  });

  it('uses the legacy single-order permissions while batch printing stays restricted', () => {
    const batchFormSource = readFileSync(
      resolve(
        appRoot,
        'src/views/mall/trade/order/modules/sf-batch-delivery-form.vue',
      ),
      'utf8',
    );

    expect(source).toContain(
      "auth: ['trade:logistics:sf-waybill:create', 'trade:order:update'],",
    );
    expect(batchFormSource.replaceAll(/\s/g, '').replaceAll(',}', '}')).toMatch(
      /orderIds\.length===1\?awaitcreateOrderSfWaybills\(\{orderId:orderIds\[0\]!,deviceId:selectedDeviceId\.value,\.\.\.fulfillmentFilter\.value\}\):awaitbatchCreateSfWaybills\(\{orderIds,deviceId:selectedDeviceId\.value,\.\.\.fulfillmentFilter\.value\}\)/,
    );
  });
});
