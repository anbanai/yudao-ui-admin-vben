import { createApp } from 'vue';

import { expect, it, vi } from 'vitest';

import TermsConfig from './terms-config.vue';

const { getTerms, publishTerms, uploadPdf } = vi.hoisted(() => ({
  getTerms: vi.fn(),
  publishTerms: vi.fn(),
  uploadPdf: vi.fn(),
}));

vi.mock('#/api/mall/product/merchant', () => ({
  getAdminMerchantApplicationTerms: getTerms,
  publishMerchantApplicationTerms: publishTerms,
  uploadMerchantApplicationTermsPdf: uploadPdf,
}));

it('uploads both PDF files and publishes their versions', async () => {
  getTerms.mockResolvedValue({ available: false, revision: 0 });
  uploadPdf.mockImplementation(
    async (file: File) => `https://files.example.com/${file.name}`,
  );
  publishTerms.mockImplementation(async ({ expectedRevision, ...terms }) => ({
    ...terms,
    available: true,
    revision: expectedRevision + 1,
  }));
  const host = document.createElement('div');
  const app = createApp(TermsConfig);
  app.mount(host);
  try {
    await vi.waitFor(() =>
      expect(host.querySelector('#agreementVersion')).not.toBeNull(),
    );
    for (const [version, fileName, label] of [
      ['agreementVersion', 'agreement.pdf', '商家服务协议'],
      ['privacyPolicyVersion', 'privacy.pdf', '隐私政策'],
    ] as const) {
      const versionInput = host.querySelector<HTMLInputElement>(`#${version}`)!;
      versionInput.value = 'v1.0';
      versionInput.dispatchEvent(new Event('input', { bubbles: true }));
      const fileInput = host.querySelector<HTMLInputElement>(
        `input[aria-label="上传${label} PDF"]`,
      )!;
      Object.defineProperty(fileInput, 'files', {
        value: [new File(['%PDF-1.7'], fileName, { type: 'application/pdf' })],
      });
      fileInput.dispatchEvent(new Event('change'));
      await vi.waitFor(() => expect(fileInput.disabled).toBe(false));
    }
    host
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() =>
      expect(publishTerms).toHaveBeenCalledWith({
        agreementUrl: 'https://files.example.com/agreement.pdf',
        agreementVersion: 'v1.0',
        expectedRevision: 0,
        privacyPolicyUrl: 'https://files.example.com/privacy.pdf',
        privacyPolicyVersion: 'v1.0',
      }),
    );
    expect(host.textContent).toContain('当前生效版本');
  } finally {
    app.unmount();
  }
});
