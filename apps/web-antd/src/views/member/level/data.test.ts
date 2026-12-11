import { expect, it, vi } from 'vitest';

import { useFormSchema, useGridColumns } from './data';

vi.mock('@vben/hooks', () => ({ getDictOptions: () => [] }));
vi.mock('#/utils', () => ({ getRangePickerDefaultProps: () => ({}) }));

it('等级表单和列表只使用消费金额作为升级门槛', () => {
  const fields = useFormSchema();
  expect(fields.map((field) => field.fieldName)).not.toContain('experience');
  expect(
    fields.find((field) => field.fieldName === 'consumptionThresholdYuan'),
  ).toMatchObject({
    rules: 'required',
    componentProps: { min: 0, precision: 2 },
  });

  const columns = useGridColumns();
  expect(columns?.map((column) => column.field)).not.toContain('experience');
  const formatter = columns?.find(
    (column) => column.field === 'consumptionThreshold',
  )?.formatter as (params: { cellValue: null | number }) => string;
  expect(formatter({ cellValue: null })).toBe('未设置');
  expect(formatter({ cellValue: 0 })).toBe('0.00');
  expect(formatter({ cellValue: 12_345 })).toBe('123.45');
});
