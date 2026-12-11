import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it } from 'vitest';

setActivePinia(createPinia());

const { schema } = await import('./data');

describe('trade config delivery form', () => {
  it('shows the optional shipping notice in the delivery tab with a 1000-character limit', () => {
    const field = schema.find(
      ({ fieldName }) => fieldName === 'deliveryShippingNotice',
    );

    expect(field).toMatchObject({
      component: 'Textarea',
      fieldName: 'deliveryShippingNotice',
      label: '运费提醒',
      componentProps: {
        maxlength: 1000,
        placeholder:
          '因打包时预估运费和快递实际收取费用存在差异，若多收取了运费，请联系小助理退还多余的运费。',
      },
      dependencies: {
        triggerFields: ['type'],
      },
    });

    const contextForTab = (type: string) => ({
      actions: undefined as never,
      controller: undefined as never,
      schema: undefined as never,
      values: { type },
    });

    expect(
      field?.dependencies?.resolve?.(contextForTab('delivery')),
    ).toMatchObject({ show: true });
    expect(
      field?.dependencies?.resolve?.(contextForTab('afterSale')),
    ).toMatchObject({ show: false });
  });
});
