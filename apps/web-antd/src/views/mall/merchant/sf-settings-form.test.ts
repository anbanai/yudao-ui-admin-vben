import { describe, expect, it } from 'vitest';

import { createSettingsForm, settingsPayload } from './sf-settings-form';

describe('merchant SF settings', () => {
  it('keeps card management separate and offers only available paper templates', () => {
    const form = createSettingsForm({
      monthlyCardMasked: '****1234',
      supportedPaperSpecs: ['100x150'],
      configured: false,
      shippingSettingsConfigured: false,
    });
    const payload = settingsPayload(form);
    expect(payload).not.toHaveProperty('monthlyCard');
    expect(payload.paperWidthMm).toBe(100);
    expect(payload.paperHeightMm).toBe(150);
    expect(payload.dpi).toBe(203);
    expect(
      createSettingsForm({
        configured: false,
        shippingSettingsConfigured: false,
        supportedPaperSpecs: [],
      }).paperSpec,
    ).toBeUndefined();
  });

  it('sends a monthly card only when entered for platform delegation', () => {
    const form = createSettingsForm({
      configured: false,
      shippingSettingsConfigured: false,
      supportedPaperSpecs: [],
    });
    form.delegateEnabled = true;
    form.monthlyCard = '  DELEGATE-CARD  ';

    expect(settingsPayload(form).monthlyCard).toBe('DELEGATE-CARD');
  });

  it('defaults new stores to self-shipping and saves opt-in and withdrawal', () => {
    const config = {
      configured: false,
      shippingSettingsConfigured: false,
      supportedPaperSpecs: [],
    };
    const form = createSettingsForm(config);
    expect(settingsPayload(form).delegateEnabled).toBe(false);
    form.delegateEnabled = true;
    expect(settingsPayload(form).delegateEnabled).toBe(true);
    const reopened = createSettingsForm({ ...config, delegateEnabled: true });
    expect(reopened.delegateEnabled).toBe(true);
    reopened.delegateEnabled = false;
    expect(settingsPayload(reopened).delegateEnabled).toBe(false);
  });

  it('saves the outbound and new return products independently', () => {
    const config = {
      configured: true,
      shippingSettingsConfigured: true,
      supportedPaperSpecs: ['76x130'],
    };
    expect(createSettingsForm(config).serviceCode).toBeUndefined();
    const form = createSettingsForm({ ...config, serviceCode: '1' });
    expect(form.returnServiceCode).toBe('1');

    form.serviceCode = '247';
    form.returnServiceCode = '2';
    expect(settingsPayload(form)).toMatchObject({
      serviceCode: '247',
      returnServiceCode: '2',
    });
    expect(
      createSettingsForm({ ...config, serviceCode: '247' }).returnServiceCode,
    ).toBe('2');
  });

  it('sends independent return details only when selected', () => {
    const form = createSettingsForm({
      configured: true,
      shippingSettingsConfigured: true,
      supportedPaperSpecs: ['76x130'],
      senderName: '发件仓',
      returnName: '售后仓',
      returnSameAsSender: false,
    });
    expect(settingsPayload(form).returnName).toBe('售后仓');
    form.returnSameAsSender = true;
    expect(settingsPayload(form)).not.toHaveProperty('returnName');
    expect(settingsPayload(form).senderName).toBe('发件仓');
  });

  it('retains unsupported saved paper while allowing a deliberate replacement', () => {
    const form = createSettingsForm({
      configured: true,
      shippingSettingsConfigured: true,
      dpi: 203,
      paperHeightMm: 150,
      paperWidthMm: 100,
      supportedPaperSpecs: ['76x130'],
    });

    expect(form.paperSpec).toBe('100x150');
    expect(settingsPayload(form).paperWidthMm).toBeUndefined();
    expect(settingsPayload(form).paperHeightMm).toBeUndefined();
    expect(settingsPayload(form).dpi).toBeUndefined();

    form.paperSpec = '76x130';
    expect(settingsPayload(form)).toMatchObject({
      dpi: 203,
      paperHeightMm: 130,
      paperWidthMm: 76,
    });
  });

  it('preserves a known paper size when the platform has no templates', () => {
    const form = createSettingsForm({
      configured: true,
      shippingSettingsConfigured: true,
      dpi: 203,
      paperHeightMm: 150,
      paperWidthMm: 100,
      supportedPaperSpecs: [],
    });

    expect(form.paperSpec).toBe('100x150');
    expect(form.hasUnavailableSavedPaper).toBe(true);
    expect(settingsPayload(form).paperWidthMm).toBeUndefined();
  });
});
