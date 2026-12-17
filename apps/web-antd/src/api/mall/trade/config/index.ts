import { requestClient } from '#/api/request';

export namespace MallTradeConfigApi {
  /** 交易中心配置 */
  export interface Config {
    id?: number;
    afterSaleRefundReasons: string[];
    afterSaleReturnReasons: string[];
    afterSaleFastRefundEnabled: boolean;
    deliveryExpressFreeEnabled: boolean;
    deliveryExpressFreePrice: number;
    deliveryPickUpEnabled: boolean;
    deliveryShippingNotice?: null | string;
    brokerageEnabled?: boolean;
    brokerageEnabledCondition?: number;
    brokerageBindMode?: number;
    brokeragePosterUrls: string[];
    brokerageFirstPercent?: number;
    brokerageSecondPercent?: number;
    brokerageWithdrawMinPrice: number;
    brokerageFrozenDays: number;
    brokerageWithdrawFeePercent: number;
    brokerageWithdrawTypes: number[];
    tencentLbsKey?: string;
    /** 客服展示类型：1-通用聊天客服，2-图片弹框客服 */
    kefuType?: number;
    /** 企微客服二维码或联系人图片地址 */
    kefuWechatQrCodeUrl?: string;
  }
}

/** 查询交易中心配置详情 */
export function getTradeConfig() {
  return requestClient.get<MallTradeConfigApi.Config>('/trade/config/get');
}

/** 保存交易中心配置 */
export function saveTradeConfig(data: MallTradeConfigApi.Config) {
  return requestClient.put('/trade/config/save', data);
}
