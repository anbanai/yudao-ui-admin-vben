import { createApp, defineComponent, h, nextTick } from 'vue';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import Profile from './profile.vue';

const api = vi.hoisted(() => ({
  getMerchantShopProfile: vi.fn(),
  updateMerchantShopProfile: vi.fn(),
  uploadMerchantShopLogo: vi.fn(),
}));

vi.mock('#/api/merchant/workbench', () => api);
vi.mock('@vben/common-ui', () => ({
  Page: (_: unknown, { slots }: { slots: { default?: () => any } }) =>
    h('main', slots.default?.()),
}));
vi.mock('vue-router', () => ({
  useRouter: () => ({ resolve: () => ({ matched: [] }) }),
}));
vi.mock('ant-design-vue', () => {
  const Button = (
    _: unknown,
    { attrs, slots }: { attrs: object; slots: { default?: () => any } },
  ) => h('button', attrs, slots.default?.());
  const Item = (
    props: { label?: string },
    { slots }: { slots: { default?: () => any } },
  ) =>
    h('div', { class: 'profile-row' }, [
      h('span', props.label),
      slots.default?.(),
    ]);
  const Descriptions = Object.assign(
    (_: unknown, { slots }: { slots: { default?: () => any } }) =>
      h('div', slots.default?.()),
    { Item },
  );
  const Modal = defineComponent({
    props: ['open', 'title'],
    emits: ['ok'],
    setup(props, { emit, slots }) {
      return () =>
        props.open
          ? h('section', { role: 'dialog' }, [
              h('h2', props.title),
              slots.default?.(),
              h('button', { onClick: () => emit('ok') }, '确定'),
            ])
          : null;
    },
  });
  const TextArea = defineComponent({
    props: ['value', 'maxlength'],
    emits: ['update:value'],
    setup(props, { emit }) {
      return () =>
        h('textarea', {
          maxlength: props.maxlength,
          value: props.value,
          onInput: (event: Event) =>
            emit('update:value', (event.target as HTMLTextAreaElement).value),
        });
    },
  });
  const Input = Object.assign(() => h('div'), { TextArea });
  const Upload = defineComponent({
    props: ['customRequest'],
    setup(props, { slots }) {
      return () =>
        h('div', [
          slots.default?.(),
          h(
            'button',
            {
              class: 'mock-upload-trigger',
              onClick: () => {
                props.customRequest?.({
                  file: new File(['logo'], 'logo.png', { type: 'image/png' }),
                  onError: () => {},
                  onSuccess: () => {},
                });
              },
            },
            '上传 Logo',
          ),
        ]);
    },
  });
  const Card = (_: unknown, { slots }: { slots: { default?: () => any } }) =>
    h('section', slots.default?.());
  const Alert = (
    props: { message?: string },
    { slots }: { slots: { action?: () => any; default?: () => any } },
  ) => h('div', [props.message, slots.default?.(), slots.action?.()]);
  return {
    Alert,
    Button,
    Card,
    Descriptions,
    Input,
    Modal,
    Upload,
    message: { error: vi.fn(), success: vi.fn() },
  };
});

let app: ReturnType<typeof createApp> | undefined;
let host: HTMLDivElement | undefined;

function mount() {
  host = document.createElement('div');
  document.body.append(host);
  app = createApp(Profile);
  app.component(
    'RouterLink',
    defineComponent({
      setup(_, { slots }) {
        return () => h('a', slots.default?.());
      },
    }),
  );
  app.mount(host);
  return host;
}

function button(label: string) {
  return [...(host?.querySelectorAll('button') ?? [])].find(
    (item) => item.textContent?.trim() === label,
  );
}

const savedProfile = {
  description: '茶叶精选',
  logoUrl: 'https://cdn.example/old-logo.png',
  merchantId: 7,
  storeName: '好茶茶堂',
};

beforeEach(() => {
  vi.resetAllMocks();
  api.getMerchantShopProfile.mockResolvedValue(savedProfile);
  api.updateMerchantShopProfile.mockResolvedValue(true);
  api.uploadMerchantShopLogo.mockResolvedValue(
    'https://cdn.example/new-logo.png',
  );
});

afterEach(() => {
  app?.unmount();
  host?.remove();
});

describe('merchant shop profile editing', () => {
  it('retries a failed profile load and labels empty fields', async () => {
    api.getMerchantShopProfile
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ storeName: '测试商家' });
    mount();
    await vi.waitFor(() =>
      expect(host?.textContent).toContain('店铺资料加载失败'),
    );

    button('重试')!.click();
    await vi.waitFor(() => expect(host?.textContent).toContain('测试商家'));
    expect(host?.textContent?.match(/未设置/g)).toHaveLength(2);
  });

  it('saves a changed description while preserving the current logo and store name', async () => {
    mount();
    await vi.waitFor(() => expect(host?.textContent).toContain('茶叶精选'));

    button('修改店铺简介')!.click();
    await nextTick();
    const textarea = host!.querySelector('textarea')!;
    textarea.value = '来自高山茶园的春茶';
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    await nextTick();
    button('确定')!.click();

    await vi.waitFor(() =>
      expect(api.updateMerchantShopProfile).toHaveBeenCalledWith({
        description: '来自高山茶园的春茶',
        logoUrl: 'https://cdn.example/old-logo.png',
        merchantId: 7,
        storeName: '好茶茶堂',
      }),
    );
    await vi.waitFor(() =>
      expect(host?.textContent).toContain('来自高山茶园的春茶'),
    );
  });

  it('does not save an unfinished or failed upload and allows retry', async () => {
    let rejectUpload!: (error: Error) => void;
    api.uploadMerchantShopLogo.mockReturnValueOnce(
      new Promise((_, reject) => {
        rejectUpload = reject;
      }),
    );
    mount();
    await vi.waitFor(() => expect(host?.textContent).toContain('好茶茶堂'));
    button('修改店铺 Logo')!.click();
    await nextTick();
    const upload = host!.querySelector<HTMLButtonElement>(
      '.mock-upload-trigger',
    )!;
    upload.click();
    button('确定')!.click();
    expect(api.updateMerchantShopProfile).not.toHaveBeenCalled();
    rejectUpload(new Error('offline'));
    await nextTick();
    button('确定')!.click();
    expect(api.updateMerchantShopProfile).not.toHaveBeenCalled();
    upload.click();
    await vi.waitFor(() =>
      expect(api.uploadMerchantShopLogo).toHaveBeenCalledTimes(2),
    );
    await nextTick();
    button('确定')!.click();
    expect(api.updateMerchantShopProfile).toHaveBeenCalledTimes(1);
  });

  it('uploads a changed logo and preserves the current description and store name', async () => {
    mount();
    await vi.waitFor(() => expect(host?.textContent).toContain('好茶茶堂'));

    button('修改店铺 Logo')!.click();
    await nextTick();
    host!.querySelector<HTMLButtonElement>('.mock-upload-trigger')!.click();
    await vi.waitFor(() =>
      expect(api.uploadMerchantShopLogo).toHaveBeenCalledTimes(1),
    );
    await nextTick();
    button('确定')!.click();

    await vi.waitFor(() =>
      expect(api.updateMerchantShopProfile).toHaveBeenCalledWith({
        description: '茶叶精选',
        logoUrl: 'https://cdn.example/new-logo.png',
        merchantId: 7,
        storeName: '好茶茶堂',
      }),
    );
    await vi.waitFor(() =>
      expect(host?.querySelector('img')?.getAttribute('src')).toBe(
        'https://cdn.example/new-logo.png',
      ),
    );
  });
});
