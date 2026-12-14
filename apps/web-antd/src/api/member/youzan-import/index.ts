import { requestClient } from '#/api/request';

export interface YouzanCustomerImportPreview {
  batchId: number | string;
  expiresAt: number | string;
  validCount: number;
  invalidCount: number;
  updatePoints?: boolean;
  updateLevel?: boolean;
  rows: Array<{
    legacyPoints?: null | number;
    levelName?: null | string;
    maskedMobile: string;
    outcome: string;
    rowNumber: number;
  }>;
}

export interface YouzanCustomerImportResult {
  batchId: number | string;
  status: number;
  merchantId?: null | string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  importedRows?: number;
  skippedRows?: number;
  changedRows?: number;
  updatePoints?: boolean;
  updateLevel?: boolean;
  expiresAt?: null | number | string;
  rows: YouzanCustomerImportPreview['rows'];
}

export function previewYouzanCustomerImport(
  file: File,
  updatePoints = true,
  updateLevel = true,
) {
  return requestClient.upload<YouzanCustomerImportPreview>(
    '/member/youzan-import/preview',
    { file, updatePoints, updateLevel },
  );
}

export function confirmYouzanCustomerImport(batchId: number | string) {
  return requestClient.post<YouzanCustomerImportResult>(
    `/member/youzan-import/confirm?batchId=${batchId}`,
  );
}

export function getYouzanCustomerImportResult(batchId: number | string) {
  return requestClient.get<YouzanCustomerImportResult>(
    `/member/youzan-import/result?batchId=${batchId}`,
  );
}

export function downloadYouzanCustomerImportTemplate() {
  return requestClient.download('/member/youzan-import/template');
}
