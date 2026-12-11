import type { PageParam, PageResult } from '@vben/request';

import type { MallDeliveryExpressTemplateApi } from '#/api/mall/trade/delivery/expressTemplate';
import type { SystemAreaApi } from '#/api/system/area';

import { merchantRequestClient } from '#/api/request';

type Template = MallDeliveryExpressTemplateApi.DeliveryExpressTemplate;
const base = '/trade/merchant/delivery/express-template';

export const getMerchantTemplatePage = (params: PageParam) =>
  merchantRequestClient.get<PageResult<Template>>(`${base}/page`, { params });
export const getMerchantTemplate = (id: number) =>
  merchantRequestClient.get<Template>(`${base}/get`, { params: { id } });
export const createMerchantTemplate = (data: Template) =>
  merchantRequestClient.post<number>(`${base}/create`, data);
export const updateMerchantTemplate = (data: Template) =>
  merchantRequestClient.put<boolean>(`${base}/update`, data);
export const deleteMerchantTemplate = (id: number) =>
  merchantRequestClient.delete<boolean>(`${base}/delete`, { params: { id } });
export const getMerchantTemplateAreas = () =>
  merchantRequestClient.get<SystemAreaApi.Area[]>(`${base}/area-tree`);
export const getMerchantSimpleTemplates = () =>
  merchantRequestClient.get<Pick<Template, 'id' | 'name' | 'senderCity'>[]>(
    `${base}/list-all-simple`,
  );
