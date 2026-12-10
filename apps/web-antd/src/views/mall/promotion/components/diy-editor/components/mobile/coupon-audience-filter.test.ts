import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const componentPath = (name: string) =>
  resolve(import.meta.dirname, name, 'property.vue');

describe('装修优惠券选择范围', () => {
  it('普通优惠券组件只查询普通券', () => {
    const source = readFileSync(componentPath('coupon-card'), 'utf8');
    expect(source).toContain(':newcomer-only="false"');
  });

  it('新人优惠券组件只查询新人券', () => {
    const source = readFileSync(componentPath('newcomer-coupon'), 'utf8');
    expect(source).toContain(':newcomer-only="true"');
  });
});
