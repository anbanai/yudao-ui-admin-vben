import type { MallSpuApi } from '#/api/mall/product/spu';

import { requestClient } from '#/api/request';

export interface ImportItem {
  key: { product: string; sku: string };
  name: string;
  specification: string;
  cents: null | number;
  stock: null | number;
  hints: Record<string, string>;
}

export interface Batch {
  batchId: string;
  confirmed: boolean;
  merchantId?: null | string;
  unusedColumns: string[];
  lines: {
    action: string;
    before?: { price: null | number; stock: null | number };
    bindingState?: 'BOUND' | 'UNBOUND' | null;
    row: { error?: string; item?: ImportItem; number: number };
  }[];
}

const root = '/product/youzan-import';
export const getAuthorizedYouzanProductMerchants = () =>
  requestClient.get<{ id: string; name: string }[]>(`${root}/merchants`);
export const template = () => requestClient.download(`${root}/template`);
export const preview = (file: File) =>
  requestClient.upload<Batch>(`${root}/preview`, { file });
export const confirmBatch = (batchId: string) =>
  requestClient.post<Batch>(`${root}/confirm`, undefined, {
    params: { batchId },
  });
export const result = (merchantId: string | undefined, batchId: string) =>
  requestClient.get<Batch>(`${root}/result`, {
    params: { merchantId, batchId },
  });
export const listPendingProductBatches = (before?: string) =>
  requestClient.get<string[]>(`${root}/pending`, { params: { before } });
export interface DraftInput {
  batchId: string;
  product: string;
  form: MallSpuApi.Spu;
  sourceByProperties: Record<string, string>;
}

type OtherSetting = keyof Pick<
  MallSpuApi.Spu,
  | 'buyLimit'
  | 'buyLimitLevel'
  | 'giveIntegral'
  | 'pointDiscountRate'
  | 'sort'
  | 'virtualSalesCount'
>;

export interface ProductDraft {
  form:
    | null
    | (Omit<MallSpuApi.Spu, OtherSetting> & {
        [K in OtherSetting]?: MallSpuApi.Spu[K] | null;
      });
  sourceByProperties: Record<string, string>;
  merchantId: null | string;
  spuId: null | string;
}

export const getProductDraft = (batchId: string, product: string) =>
  requestClient.get<ProductDraft>(`${root}/draft`, {
    params: { batchId, product },
  });

export const saveProductDraft = (draft: DraftInput) =>
  requestClient.post<ProductDraft>(`${root}/draft`, draft);

export const createOfflineProductDraft = (
  merchantId: string,
  draft: DraftInput,
) =>
  requestClient.post<string>(`${root}/create-unlisted`, draft, {
    params: { merchantId },
  });

export const supplement = (
  merchantId: string,
  batchId: string,
  product: string,
  form: MallSpuApi.Spu,
  sourceByProperties: Record<string, string>,
) =>
  requestClient.post<number>(
    `${root}/supplement`,
    { batchId, product, form, sourceByProperties },
    { params: { merchantId } },
  );

export interface MigrationPath {
  path: string;
  name: string;
  action: 'CHOOSE' | 'MATCH';
  candidates: number[];
}

export interface MigrationGroupChoice {
  name: string;
  action: 'CHOOSE' | 'MATCH';
  candidates: number[];
}

export interface MigrationGroupOption {
  id: number;
  name: string;
}

export interface MigrationPreview {
  categories: { id: number; name: string; parentId: null | number }[];
  paths: MigrationPath[];
  disabledGroups: string[];
  groupChoices: MigrationGroupChoice[];
  groupOptions: MigrationGroupOption[];
  products: { name: string; product: string }[];
}

export interface MigrationOptions {
  // Legacy fields remain readable by the offline draft editor and old task records.
  merchantId?: string;
  brandId?: number;
  deliveryTypes?: number[];
  deliveryTemplateId?: number;
  categoryPictures?: Record<string, string>;
  products: Record<string, { brandId: number; merchantId: string }>;
  merchants: Record<
    string,
    { deliveryTemplateId?: number; deliveryTypes: number[] }
  >;
  categoryOverrides: Record<string, number>;
  groupOverrides: Record<string, number>;
}

export interface MigrationItem {
  product: string;
  name: string;
  status: 'DONE' | 'DRAFT' | 'QUEUED' | 'RUNNING';
  imageCount: number;
  issues: string[];
  spuId: null | string;
  merchantId?: null | string;
  brandId?: null | number;
}

export interface MigrationProgress {
  options: MigrationOptions | null;
  started: boolean;
  merchantId: null | string;
  merchantIds: string[];
  items: MigrationItem[];
}

const migration = `${root}/migration`;
export const getMigrationPreview = (batchId: string) =>
  requestClient.get<MigrationPreview>(`${migration}/preview`, {
    params: { batchId },
  });
export const getMigrationProgress = (batchId: string) =>
  requestClient.get<MigrationProgress>(`${migration}/progress`, {
    params: { batchId },
  });
export const startMigration = (batchId: string, options: MigrationOptions) =>
  requestClient.post<MigrationProgress>(`${migration}/start`, options, {
    params: { batchId },
  });
export const retryMigrationItem = (batchId: string, product: string) =>
  requestClient.post<MigrationProgress>(`${migration}/retry`, undefined, {
    params: { batchId, product },
  });
