import { isTenantEnable } from '@vben/hooks';
import { RequestClient } from '@vben/request';
import { useAccessStore } from '@vben/stores';

const publicAppClient = new RequestClient({
  baseURL: import.meta.env.VITE_BASE_URL || '/',
});

export namespace MemberSocialApi {
  export interface WxaQrcodeRequest {
    path: string;
    scene: string;
    width?: number;
  }
}

export async function getWxaQrcode(
  data: MemberSocialApi.WxaQrcodeRequest,
): Promise<string> {
  const access = useAccessStore();
  const { data: result } = await publicAppClient.post<{
    data: { code: number; data?: string; msg?: string };
  }>(
    '/app-api/member/social-user/wxa-qrcode',
    { autoColor: true, checkPath: false, hyaline: false, width: 280, ...data },
    {
      headers: {
        'tenant-id': isTenantEnable()
          ? (access.visitTenantId ?? access.tenantId)
          : undefined,
      },
    },
  );
  if (result.code !== 0 || !result.data) {
    throw new Error(result.msg || '小程序码生成失败');
  }
  return `data:image/png;base64,${result.data}`;
}
