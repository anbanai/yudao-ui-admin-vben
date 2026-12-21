import { requestClient } from '#/api/request';

export namespace MallSfLogisticsApi {
  export interface Account {
    id?: number;
    name: string;
    partnerId?: string;
    partnerIdMasked?: string;
    checkWord?: string;
    signingMode: 'SIMPLE_MD5' | 'STANDARD_MD5';
    defaultFlag: boolean;
    status: number;
  }

  export interface Device {
    id?: number;
    merchantId?: null | number;
    deviceCode: string;
    deviceName: string;
    printerName?: string;
    pending?: boolean;
    enrollmentExpiresTime?: string;
    defaultFlag: boolean;
    status: number;
    version?: string;
    lastPollTime?: number | string;
    configFile?: string;
  }

  export interface PrintDeviceOption {
    id: number;
    name: string;
  }

  export interface Waybill {
    cancellable?: boolean;
    reprintable?: boolean;
    id: number;
    orderId: number;
    subOrderId?: number;
    merchantId?: number;
    merchantName?: string;
    shippingCardId?: number;
    shippingCardName?: string;
    serviceCode?: null | string;
    senderCity?: string;
    merchantMonthlyCardMasked?: string;
    orderNo: string;
    providerOrderNo: string;
    waybillNo?: string;
    status:
      | 'CANCEL_UNKNOWN'
      | 'CANCELLED'
      | 'CANCELLING'
      | 'CREATED'
      | 'CREATING'
      | 'FAILED'
      | 'UNKNOWN';
    deliveryStatus: 'CONFLICT' | 'DELIVERED' | 'PENDING';
    printStatus?:
      | 'ACCEPTED'
      | 'CANCELLED'
      | 'DISPATCHED'
      | 'FAILED'
      | 'PENDING'
      | 'SUCCESS'
      | 'UNKNOWN';
    jobId?: string;
    deviceId?: number;
    deviceName?: string;
    reused: boolean;
    errorCode?: string;
    errorMessage?: string;
    createTime?: string;
  }

  export interface PrintTask {
    id: number;
    requestId: string;
    jobId: string;
    orderId?: number;
    waybillId?: number;
    deviceId: number;
    deviceName?: string;
    status: string;
    format: string;
    paperWidthMm: number;
    paperHeightMm: number;
    dpi: number;
    copies: number;
    leaseExpireTime?: number | string;
    lastError?: string;
    autoRetryCount?: number;
    createTime?: number | string;
  }

  export interface Trace {
    id: number;
    status?: string;
    content: string;
    location?: string;
    operateTime: number | string;
  }
}

const baseUrl = '/trade/logistics/sf';

export const getSfAccounts = () =>
  requestClient.get<MallSfLogisticsApi.Account[]>(`${baseUrl}/accounts`);
export const saveSfAccount = (data: MallSfLogisticsApi.Account) =>
  requestClient.post<number>(`${baseUrl}/accounts`, data);
export interface MerchantSfConfig {
  merchantId?: number;
  configured: boolean;
  monthlyCardMasked?: string;
  supportedPaperSpecs?: string[];
}
export const getMerchantSfConfig = (merchantId: number) =>
  requestClient.get<MerchantSfConfig>(
    `${baseUrl}/merchant-config/get?merchantId=${merchantId}`,
  );
export const getMerchantSfSupportedPaperSpecs = () =>
  requestClient.get<string[]>(
    `${baseUrl}/merchant-config/supported-paper-specs`,
  );
export const getSfDelegateMerchants = () =>
  requestClient.get<Record<string, string>>(
    `${baseUrl}/merchant-config/delegates`,
  );
export const getPrintDevices = () =>
  requestClient.get<MallSfLogisticsApi.Device[]>(`${baseUrl}/devices`);
export const getPrintDeviceOptions = () =>
  requestClient.get<MallSfLogisticsApi.PrintDeviceOption[]>(
    `${baseUrl}/devices/print-options`,
  );
export const enrollPrintDevice = (merchantId?: number) =>
  merchantId === undefined
    ? requestClient.post<MallSfLogisticsApi.Device>(`${baseUrl}/devices/enroll`)
    : requestClient.post<MallSfLogisticsApi.Device>(
        `${baseUrl}/devices/enroll`,
        {
          merchantId,
        },
      );
export const testPrintDevice = (
  deviceId: number,
  data: { paperHeightMm: number; paperWidthMm: number },
) =>
  requestClient.post<MallSfLogisticsApi.PrintTask>(
    `${baseUrl}/devices/${deviceId}/test-print`,
    data,
  );
export const createSfWaybill = (data: {
  deviceId: number;
  orderId: number;
  sfDelegateMerchantId?: number;
  subOrderId: number;
}) =>
  requestClient.post<MallSfLogisticsApi.Waybill>(
    `${baseUrl}/waybills/create`,
    data,
  );
export const batchCreateSfWaybills = (data: {
  deviceId: number;
  merchantId: number;
  orderIds: number[];
  shippingCardId: number;
}) =>
  requestClient.post<MallSfLogisticsApi.Waybill[]>(
    `${baseUrl}/waybills/batch-create`,
    data,
  );
export const createOrderSfWaybills = (data: {
  deviceId: number;
  merchantId: number;
  orderId: number;
  shippingCardId: number;
}) =>
  requestClient.post<MallSfLogisticsApi.Waybill[]>(
    `${baseUrl}/waybills/order-create`,
    data,
  );
export const getSfWaybills = (orderId?: number) =>
  requestClient.get<MallSfLogisticsApi.Waybill[]>(`${baseUrl}/waybills`, {
    params: { orderId },
  });
export const cancelSfWaybill = (id: number) =>
  requestClient.post(`${baseUrl}/waybills/${id}/cancel`);
export const reprintSfWaybill = (id: number, deviceId?: number) =>
  requestClient.post<MallSfLogisticsApi.Waybill>(
    `${baseUrl}/waybills/${id}/reprint${deviceId ? `?deviceId=${deviceId}` : ''}`,
  );
export const getPrintTasks = () =>
  requestClient.get<MallSfLogisticsApi.PrintTask[]>(`${baseUrl}/print-tasks`);
export const getSfWaybillTrace = (id: number) =>
  requestClient.get<MallSfLogisticsApi.Trace[]>(
    `${baseUrl}/waybills/${id}/trace`,
  );
export const syncSfWaybillTrace = (id: number) =>
  requestClient.post<MallSfLogisticsApi.Trace[]>(
    `${baseUrl}/waybills/${id}/trace/sync`,
  );
