import type { Slots } from 'vue';

import { createApp, h } from 'vue';

import { Modal } from 'ant-design-vue';
import { expect, it, vi } from 'vitest';

import {
  confirmYouzanCustomerImport,
  getYouzanCustomerImportResult,
  previewYouzanCustomerImport,
} from '#/api/member/youzan-import';

import MemberImport from './index.vue';

vi.mock('@vben/access', () => ({
  useAccess: () => ({ hasAccessByCodes: () => true }),
}));
vi.mock('@vben/common-ui', () => ({
  Page: (_: unknown, { slots }: { slots: Slots }) =>
    h('main', [slots.extra?.(), slots.default?.()]),
}));
vi.mock('#/api/member/youzan-import', () => ({
  confirmYouzanCustomerImport: vi.fn(),
  getYouzanCustomerImportResult: vi.fn(),
  previewYouzanCustomerImport: vi.fn(),
}));

it('refreshes the preview after option changes and separates cross-page validation skips from confirmation skips', async () => {
  const preview = {
    batchId: 12,
    expiresAt: 1_795_876_766_319,
    validCount: 2,
    invalidCount: 0,
    updatePoints: true,
    updateLevel: true,
    rows: [
      {
        rowNumber: 2,
        maskedMobile: '138****0001',
        legacyPoints: 0,
        levelName: '黄金会员',
        outcome: '确认后按手机号匹配会员',
      },
      {
        rowNumber: 3,
        maskedMobile: '138****0002',
        legacyPoints: 150,
        levelName: null,
        outcome: '确认后按手机号匹配会员',
      },
    ],
  };
  vi.mocked(previewYouzanCustomerImport).mockResolvedValue(preview);
  const invalidRows = [
    '客户积分必须为非负整数',
    '手机号缺失或格式无效',
    '手机号缺失或格式无效',
  ].map((outcome, index) => ({
    maskedMobile: '***',
    outcome,
    rowNumber: index + 22,
  }));
  vi.mocked(confirmYouzanCustomerImport).mockResolvedValue({
    ...preview,
    batchId: 13,
    updateLevel: false,
    status: 1,
    importedRows: 18,
    skippedRows: 2,
    changedRows: 1,
    merchantId: null,
    totalRows: 23,
    validRows: 20,
    invalidRows: 3,
    rows: [
      ...Array.from({ length: 18 }, (_, index) => ({
        ...preview.rows[0]!,
        rowNumber: index + 2,
        outcome: '已导入现有会员',
      })),
      { ...preview.rows[1]!, rowNumber: 20, outcome: '历史快照已处理，跳过' },
      { ...preview.rows[1]!, rowNumber: 21, outcome: '重复快照，跳过' },
      ...invalidRows,
    ],
  });
  const button = (label: string) =>
    [...document.querySelectorAll('button')].find(
      (el) => el.textContent?.trim() === label,
    )!;
  const host = document.createElement('div');
  document.body.append(host);
  const app = createApp(MemberImport);
  try {
    app.mount(host);
    const file = new File(['fixture'], '客户.csv');
    const input = host.querySelector<HTMLInputElement>('input[type=file]')!;
    Object.defineProperty(input, 'files', { value: [file] });
    input.dispatchEvent(new Event('change', { bubbles: true }));
    const submit = [...host.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === '上传并预览',
    )!;
    await vi.waitFor(() => expect(submit.disabled).toBe(false));
    submit.click();
    await vi.waitFor(() =>
      expect(host.querySelectorAll('tr.ant-table-row')).toHaveLength(2),
    );
    expect(previewYouzanCustomerImport).toHaveBeenCalledWith(file, true, true);
    const rows = [...host.querySelectorAll('tr.ant-table-row')].map((row) =>
      [...row.querySelectorAll('td')].map((cell) => cell.textContent),
    );
    expect(rows).toEqual([
      ['2', '138****0001', '0', '黄金会员', '确认后按手机号匹配会员'],
      ['3', '138****0002', '150', '—', '确认后按手机号匹配会员'],
    ]);
    expect(host.textContent).not.toContain('1795876766319');
    expect(host.textContent).not.toContain('校验跳过原因');

    const level = host.querySelectorAll<HTMLInputElement>(
      'input[type=checkbox]',
    )[1]!;
    level.click();
    await vi.waitFor(() => expect(button('确认导入')).toBeUndefined());
    vi.mocked(previewYouzanCustomerImport).mockResolvedValueOnce({
      ...preview,
      batchId: 13,
      updateLevel: false,
      validCount: 20,
      invalidCount: 3,
      rows: [
        ...Array.from({ length: 20 }, (_, index) => ({
          ...preview.rows[0]!,
          rowNumber: index + 2,
          outcome: '确认后按手机号匹配会员',
        })),
        ...invalidRows,
      ],
    });
    submit.click();
    await vi.waitFor(() => expect(button('确认导入')).toBeTruthy());
    const reasons = () =>
      [...host.querySelectorAll('[aria-label="校验跳过原因"] li')].map((item) =>
        item.textContent?.trim(),
      );
    const expectedReasons = [
      '手机号缺失或格式无效：2 行',
      '客户积分必须为非负整数：1 行',
    ];
    expect(reasons()).toEqual(expectedReasons);
    expect(previewYouzanCustomerImport).toHaveBeenLastCalledWith(
      file,
      true,
      false,
    );
    button('确认导入').click();
    await vi.waitFor(() =>
      expect(
        document.querySelector('.ant-modal-confirm .ant-btn-primary'),
      ).toBeTruthy(),
    );
    expect(document.querySelector('.ant-modal-confirm')?.textContent).toContain(
      '未匹配、账号停用或手机号变化的行会跳过',
    );
    expect(
      document.querySelector('.ant-modal-confirm')?.textContent,
    ).not.toContain('验证手机号后领取');
    document
      .querySelector<HTMLButtonElement>('.ant-modal-confirm .ant-btn-primary')!
      .click();
    await vi.waitFor(() =>
      expect(host.textContent).toContain('导入批次处理完成'),
    );
    expect(confirmYouzanCustomerImport).toHaveBeenCalledWith(13);
    expect(reasons()).toEqual(expectedReasons);
    expect(host.textContent).toContain(
      '确认时跳过 2 行（其中来源数据变化 1 行）',
    );
    expect(host.querySelector('.ant-select')).toBeNull();
  } finally {
    Modal.destroyAll();
    app.unmount();
    host.remove();
  }
});

it('reports a stopped legacy batch without exposing a retry action', async () => {
  vi.clearAllMocks();
  const failed = {
    batchId: '2',
    status: 4,
    totalRows: 7,
    validRows: 6,
    invalidRows: 1,
    rows: [{ rowNumber: 2, maskedMobile: '***', outcome: '历史处理结果' }],
  };
  vi.mocked(getYouzanCustomerImportResult).mockResolvedValue(failed);
  const host = document.createElement('div');
  document.body.append(host);
  const app = createApp(MemberImport);
  const button = (label: string) =>
    [...document.querySelectorAll('button')].find(
      (element) => element.textContent?.replaceAll(/\s/g, '') === label,
    );
  try {
    app.mount(host);
    button('查询批次')!.click();
    await vi.waitFor(() =>
      expect(document.querySelector('#member-youzan-batch')).toBeTruthy(),
    );
    const input = document.querySelector<HTMLInputElement>(
      '#member-youzan-batch',
    )!;
    input.value = '2';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await vi.waitFor(() => expect(button('查询')?.disabled).toBe(false));
    button('查询')!.click();
    await vi.waitFor(() =>
      expect(host.textContent).toContain('历史批次未处理'),
    );
    expect(host.textContent).toContain('历史领取批次已停止处理');
    expect(host.textContent).toContain('无法完整统计');
    expect(host.querySelector('[aria-label="校验跳过原因"]')).toBeNull();
    expect(button('重试处理')).toBeUndefined();
    expect(confirmYouzanCustomerImport).not.toHaveBeenCalled();
  } finally {
    app.unmount();
    host.remove();
  }
});
