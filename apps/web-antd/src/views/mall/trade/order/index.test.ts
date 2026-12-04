import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const source = readFileSync(
  fileURLToPath(new URL('index.vue', import.meta.url)),
  'utf8',
);

describe('trade order page layout', () => {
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
});
