import type { PageParam, PageResult } from '@vben/request';

import type { MallDeliveryExpressTemplateApi } from '#/api/mall/trade/delivery/expressTemplate';

import { requestClient } from '#/api/request';

export namespace MallSpuApi {
  export interface MemberShopPageReq extends PageParam {
    memberShopEnabled?: boolean;
    tabType?: number;
    sortField?: string;
    sortAsc?: boolean;
  }

  /** 商品 SPU */
  export interface Spu {
    id?: number; // 商品编号
    name?: string; // 商品名称
    categoryId?: number; // 商品分类
    groupIds?: number[]; // 商品分组
    keyword?: string; // 关键字
    unit?: number; // 单位
    picUrl?: string; // 商品封面图
    sliderPicUrls?: string[]; // 商品轮播图
    introduction?: string; // 商品简介
    deliveryTypes?: number[]; // 配送方式
    deliveryTemplateId?: number; // 运费模版
    brandId?: number; // 商品品牌编号
    merchantId?: number; // 销售商家编号
    merchantName?: string; // 商家名称
    specType?: boolean; // 商品规格（新增商品固定为多规格）
    subCommissionType?: boolean; // 分销类型
    isPreSale?: boolean; // 是否预售
    deliveryDays?: number; // 付款后发货天数
    buyLimit?: number; // 限购数量，0 表示不限购
    buyLimitLevel?: 'ALL' | `L${number}`; // 等级限购
    pointDiscountRate?: number; // 积分抵扣比例，范围 0-1
    memberPriceEnabled?: boolean; // 是否启用平台会员等级折扣
    memberShopEnabled?: boolean; // 是否加入会员商城
    skus?: Sku[]; // sku数组
    description?: string; // 商品详情
    sort?: number; // 商品排序
    giveIntegral?: number; // 赠送积分
    virtualSalesCount?: number; // 虚拟销量
    price?: number; // 商品价格
    combinationPrice?: number; // 商品拼团价格
    seckillPrice?: number; // 商品秒杀价格
    salesCount?: number; // 商品销量
    marketPrice?: number; // 市场价
    costPrice?: number; // 成本价
    stock?: number; // 商品库存
    createTime?: Date; // 商品创建时间
    status?: number; // 商品状态
    browseCount?: number; // 浏览量
    groupSort?: number; // 组内排序（仅分组成员分页返回）
    marketingConfig?: {
      pointProduct?: boolean;
      pointQuantity?: number;
      priceSymbol?: string;
    };
  }

  /** 商品 SKU */
  export interface Sku {
    id?: number; // 商品 SKU 编号
    name?: string; // 商品 SKU 名称
    spuId?: number; // SPU 编号
    properties?: Property[]; // 属性数组
    price?: number | string; // 商品价格
    marketPrice?: number | string; // 市场价
    costPrice?: number | string; // 成本价
    barCode?: string; // 商品条码
    picUrl?: string; // 图片地址
    stock?: number; // 库存
    weight?: number; // 商品重量，单位：kg 千克
    volume?: number; // 商品体积，单位：m^3 平米
    firstBrokeragePrice?: number | string; // 一级分销的佣金
    secondBrokeragePrice?: number | string; // 二级分销的佣金
    salesCount?: number; // 商品销量
  }

  /** 商品属性 */
  export interface Property {
    propertyId?: number; // 属性编号
    propertyName?: string; // 属性名称
    valueId?: number; // 属性值编号
    valueName?: string; // 属性值名称
  }

  /** 商品状态更新请求 */
  export interface SpuStatusUpdateReqVO {
    id: number; // 商品编号
    status: number; // 商品状态
  }
}

/** 获得商品 SPU 列表 */
export function getSpuPage(params: MallSpuApi.MemberShopPageReq) {
  const query = resolveSpuGroupQuery(params);
  return requestClient.get<PageResult<MallSpuApi.Spu>>(
    query.hasGroupFilter
      ? '/product/group/spu-filter-page'
      : '/product/spu/page',
    { params: query.params },
  );
}

/** 获得商品 SPU 列表 tabsCount（支持按 name/categoryId/createTime 筛选） */
export function getTabsCount(params?: Record<string, any>) {
  const query = resolveSpuGroupQuery(params);
  return requestClient.get<Record<string, number>>(
    query.hasGroupFilter
      ? '/product/group/spu-filter-count'
      : '/product/spu/get-count',
    { params: query.params },
  );
}

/** 只在使用分组条件时切换接口，保留分类、名称、时间和销售标签的交集。 */
function resolveSpuGroupQuery(params?: Record<string, any>) {
  if (!params) return { hasGroupFilter: false, params };
  const { groupIds, ungrouped, ...filters } = params;
  if (ungrouped === true) {
    return { hasGroupFilter: true, params: { ...filters, ungrouped: true } };
  }
  if (Array.isArray(groupIds) && groupIds.length > 0) {
    return { hasGroupFilter: true, params: { ...filters, groupIds } };
  }
  return { hasGroupFilter: false, params: filters };
}

/** 创建商品 SPU */
export function createSpu(data: MallSpuApi.Spu) {
  return requestClient.post<number>('/product/spu/create', data);
}

/** 更新商品 SPU */
export function updateSpu(data: MallSpuApi.Spu) {
  return requestClient.put('/product/spu/update', data);
}

/** 更新商品 SPU 状态 */
export function updateStatus(data: MallSpuApi.SpuStatusUpdateReqVO) {
  return requestClient.put('/product/spu/update-status', data);
}

/** 获得商品 SPU */
export function getSpu(id: number) {
  return requestClient.get<
    MallSpuApi.Spu & {
      deliveryTemplate?: MallDeliveryExpressTemplateApi.TemplateSummary | null;
    }
  >(`/product/spu/get-detail?id=${id}`);
}

/** 获得商品 SPU 详情列表 */
export function getSpuDetailList(ids: number[]) {
  return requestClient.get<MallSpuApi.Spu[]>(`/product/spu/list?spuIds=${ids}`);
}

/** 删除商品 SPU */
export function deleteSpu(id: number) {
  return requestClient.delete(`/product/spu/delete?id=${id}`);
}

/** 导出商品 SPU Excel */
export function exportSpu(params: PageParam) {
  const query = resolveSpuGroupQuery(params);
  return requestClient.download(
    query.hasGroupFilter
      ? '/product/group/spu-filter-export'
      : '/product/spu/export-excel',
    { params: query.params },
  );
}

/** 获得商品 SPU 精简列表 */
export function getSpuSimpleList() {
  return requestClient.get<MallSpuApi.Spu[]>('/product/spu/list-all-simple');
}
