import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getWxaQrcode } from './index';

const requestMocks = vi.hoisted(() => ({ post: vi.fn() }));

vi.mock('@vben/hooks', () => ({ isTenantEnable: () => true }));
vi.mock('@vben/stores', () => ({
  useAccessStore: () => ({ tenantId: 1, visitTenantId: 2 }),
}));
vi.mock('@vben/request', () => ({
  RequestClient: class {
    post = requestMocks.post;
  },
}));

describe('小程序码 API', () => {
  beforeEach(() => requestMocks.post.mockReset());

  it('拒绝业务失败或空码图', async () => {
    requestMocks.post.mockResolvedValue({ data: { code: 1, msg: '获取失败' } });
    await expect(
      getWxaQrcode({ path: 'pages/coupon/detail', scene: 'abc' }),
    ).rejects.toThrow('获取失败');
  });

  it('调用 App API 并规范化 base64', async () => {
    requestMocks.post.mockResolvedValue({
      data: { code: 0, data: 'iVBORw0KGgoAAA' },
    });

    await expect(
      getWxaQrcode({
        path: 'pages/index/index',
        scene: 'spm=0.2.88.3.2',
        width: 280,
      }),
    ).resolves.toBe('data:image/png;base64,iVBORw0KGgoAAA');

    expect(requestMocks.post).toHaveBeenCalledWith(
      '/app-api/member/social-user/wxa-qrcode',
      {
        autoColor: true,
        checkPath: false,
        hyaline: false,
        path: 'pages/index/index',
        scene: 'spm=0.2.88.3.2',
        width: 280,
      },
      { headers: { 'tenant-id': 2 } },
    );
  });
});
