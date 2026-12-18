import { requestClient } from '#/api/request';

export interface ShareCoverConfig {
  default: string;
  defaultTitle: string;
  home: string;
  homeTitle: string;
  user: string;
  userTitle: string;
  pages: Record<string, string>;
  pageTitles: Record<string, string>;
}

export interface ShareCoverConfigRecord {
  id?: number;
  category: string;
  name: string;
  key: string;
  value: string;
  type: number;
  visible: boolean;
  remark: string;
}

export function getShareCoverConfig() {
  return requestClient.get<ShareCoverConfig>('/infra/share-cover/get');
}

export function saveShareCoverConfig(data: ShareCoverConfig) {
  return requestClient.put('/infra/share-cover/save', data);
}
