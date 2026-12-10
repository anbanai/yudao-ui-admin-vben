import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const appRoot = existsSync(
  resolve(
    process.cwd(),
    'src/views/mall/trade/order/modules/sf-batch-delivery-form.vue',
  ),
)
  ? process.cwd()
  : resolve(process.cwd(), 'apps/web-antd');
const source = readFileSync(
  resolve(
    appRoot,
    'src/views/mall/trade/order/modules/sf-batch-delivery-form.vue',
  ),
  'utf8',
);

describe('sF batch delivery confirmation flow', () => {
  it('shows the fulfillment preview before printing and submits only after confirmation', () => {
    expect(source).toContain('const previewRows = computed');
    expect(source).toContain('v-if="!submitted"');
    expect(source).toContain(':show-confirm-button="!submitted"');
    expect(source).toContain('submitted.value = true');
    expect(source).toContain('results.value = []');

    const openChangeStart = source.indexOf('async onOpenChange(open)');
    const openChangeEnd = source.indexOf('\n  },\n});', openChangeStart);
    const openChangeSource = source.slice(openChangeStart, openChangeEnd);
    expect(openChangeSource).toContain('getPrintDeviceOptions()');
    expect(openChangeSource).not.toContain('createOrderSfWaybills(');
    expect(openChangeSource).not.toContain('batchCreateSfWaybills(');
  });
});
