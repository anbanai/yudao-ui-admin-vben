import type { HttpResponse, PageResult } from '@vben/request';

import type { MallPointActivityApi } from './index';

import type { MallSpuApi } from '#/api/mall/product/spu';

import { isTenantEnable } from '@vben/hooks';
import { RequestClient } from '@vben/request';
import { useAccessStore } from '@vben/stores';

type Activity = Pick<
  MallPointActivityApi.PointActivity,
  'id' | 'point' | 'price' | 'spuId' | 'stock' | 'totalStock'
>;
const client = new RequestClient({
  baseURL: import.meta.env.VITE_BASE_URL || '/',
});

// 装修预览使用所访问租户的游客视角。
async function get<T>(path: string, params: Record<string, number | string>) {
  const access = useAccessStore();
  const { data } = await client.get<{ data: HttpResponse<T> }>(path, {
    params,
    headers: {
      'tenant-id': isTenantEnable()
        ? (access.visitTenantId ?? access.tenantId)
        : undefined,
    },
  });
  if (data.code !== 0) throw new Error(data.msg || '加载积分商品失败');
  return data.data;
}

export function getStorefrontPointPage(pageNo: number, pageSize: number) {
  return get<PageResult<Activity>>('/app-api/promotion/point-activity/page', {
    pageNo,
    pageSize,
  });
}

export function getStorefrontPointList(ids: number[]) {
  return get<Activity[]>('/app-api/promotion/point-activity/list-by-ids', {
    ids: ids.join(','),
  });
}

export function getStorefrontSpus(ids: number[]) {
  return get<MallSpuApi.Spu[]>('/app-api/product/spu/list-by-ids', {
    ids: ids.join(','),
  });
}
