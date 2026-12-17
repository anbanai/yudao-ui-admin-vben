import { describe, expect, it } from 'vitest';

import { createDelegationForm, delegationPayload } from './sf-settings-form';

describe('merchant SF settings', () => {
  it('maintains or revokes an existing delegation without updating defaults', () => {
    const form = createDelegationForm({
      configured: true,
      delegateEnabled: true,
      senderName: ' 代发仓 ',
      shippingSettingsConfigured: true,
      supportedPaperSpecs: ['76x130'],
    });
    expect(delegationPayload(form)).not.toHaveProperty('monthlyCard');
    form.monthlyCard = '  DELEGATE-CARD  ';
    expect(delegationPayload(form)).toMatchObject({
      delegateEnabled: true,
      monthlyCard: 'DELEGATE-CARD',
      senderName: '代发仓',
    });
    expect(delegationPayload(form)).not.toHaveProperty('serviceCode');
    form.delegateEnabled = false;
    expect(delegationPayload(form)).toEqual({ delegateEnabled: false });
  });
});
