/* eslint-disable vue/one-component-per-file -- Lightweight component stubs for this view test. */
import { createApp, defineComponent, h, nextTick } from 'vue';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ShareConfig from './index.vue';

const mocks = vi.hoisted(() => ({
  getConfig: vi.fn(),
  saveConfig: vi.fn(),
  warning: vi.fn(),
}));

vi.mock('#/api/infra/share-cover', () => ({
  getShareCoverConfig: mocks.getConfig,
  saveShareCoverConfig: mocks.saveConfig,
}));
vi.mock('@vben/common-ui', () => ({
  Page: defineComponent({
    setup:
      (_, { slots }) =>
      () =>
        h('main', slots.default?.()),
  }),
}));
vi.mock('ant-design-vue', () => {
  const Container = defineComponent({
    setup:
      (_, { slots }) =>
      () =>
        h('div', slots.default?.()),
  });
  return {
    Button: defineComponent({
      setup:
        (_, { slots }) =>
        () =>
          h('button', slots.default?.()),
    }),
    Form: Container,
    FormItem: Container,
    Input: defineComponent({
      props: { value: { type: String, default: '' } },
      emits: ['update:value'],
      setup:
        (props, { emit }) =>
        () =>
          h('input', {
            value: props.value,
            onInput: (event: Event) =>
              emit('update:value', (event.target as HTMLInputElement).value),
          }),
    }),
    message: { error: vi.fn(), success: vi.fn(), warning: mocks.warning },
  };
});
vi.mock('#/components/upload/image-upload.vue', () => ({
  default: defineComponent({ setup: () => () => h('span') }),
}));

const pagePlaceholder = '页面标识，如 page:123';
let app: ReturnType<typeof createApp>;
let host: HTMLDivElement;

function inputs(placeholder: string) {
  return [
    ...host.querySelectorAll<HTMLInputElement>(
      `input[placeholder="${placeholder}"]`,
    ),
  ];
}

async function edit(input: HTMLInputElement | undefined, value: string) {
  expect(input).toBeDefined();
  input!.value = value;
  input!.dispatchEvent(new Event('input', { bubbles: true }));
  await nextTick();
}

async function click(label: string, index = 0) {
  const buttons = [...host.querySelectorAll('button')].filter(
    (button) => button.textContent?.trim() === label,
  );
  expect(buttons[index]).toBeDefined();
  buttons[index]!.click();
  await nextTick();
}

beforeEach(async () => {
  vi.clearAllMocks();
  mocks.getConfig.mockResolvedValue({
    default: '',
    home: '',
    user: '',
    pages: { 'page:1': 'first.jpg', 'page:2': 'second.jpg' },
    pageTitles: { 'page:1': '原宣传语', 'page:2': '第二页' },
  });
  mocks.saveConfig.mockResolvedValue(true);
  host = document.createElement('div');
  document.body.append(host);
  app = createApp(ShareConfig);
  app.directive('access', {});
  app.mount(host);
  await vi.waitFor(() => {
    if (inputs(pagePlaceholder).length !== 3)
      throw new Error('Configuration has not loaded');
  });
});

afterEach(() => {
  app.unmount();
  host.remove();
});

describe('share configuration', () => {
  it('preserves edited titles when adding a title-only page', async () => {
    await edit(inputs('分享宣传语，可留空')[0], '编辑中的宣传语');
    await edit(inputs(pagePlaceholder).at(-1), 'page:3');
    await edit(inputs('分享宣传语，可留空').at(-1), '第三页');
    await click('添加页面');
    expect(inputs('分享宣传语，可留空')[0]?.value).toBe('编辑中的宣传语');
    await click('保存配置');
    await vi.waitFor(() =>
      expect(mocks.saveConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          defaultTitle: '',
          homeTitle: '',
          userTitle: '',
          pageTitles: {
            'page:1': '编辑中的宣传语',
            'page:2': '第二页',
            'page:3': '第三页',
          },
        }),
      ),
    );
  });

  it('removes a renamed row while preserving other edits', async () => {
    await edit(inputs('分享宣传语，可留空')[0], '保留此编辑');
    await edit(inputs(pagePlaceholder)[1], 'page:renamed');
    await click('移除', 1);
    expect(inputs(pagePlaceholder)).toHaveLength(2);
    expect(inputs('分享宣传语，可留空')[0]?.value).toBe('保留此编辑');
    await click('保存配置');
    await vi.waitFor(() =>
      expect(mocks.saveConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          pages: { 'page:1': 'first.jpg' },
          pageTitles: { 'page:1': '保留此编辑' },
        }),
      ),
    );
  });

  it('saves a pending title-only page and trims the promotional copy', async () => {
    await edit(inputs('例如：发现一杯好茶')[0], '  默认宣传语  ');
    await edit(inputs(pagePlaceholder).at(-1), ' page:3 ');
    await edit(inputs('分享宣传语，可留空').at(-1), '  第三页  ');
    await click('保存配置');
    await vi.waitFor(() =>
      expect(mocks.saveConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          defaultTitle: '默认宣传语',
          pageTitles: {
            'page:1': '原宣传语',
            'page:2': '第二页',
            'page:3': '第三页',
          },
        }),
      ),
    );
  });

  it('rejects duplicate additions while keeping the existing rows', async () => {
    await edit(inputs(pagePlaceholder).at(-1), 'page:1');
    await edit(inputs('分享宣传语，可留空').at(-1), '重复配置');
    await click('添加页面');
    expect(inputs(pagePlaceholder)).toHaveLength(3);
    expect(inputs('分享宣传语，可留空')[0]?.value).toBe('原宣传语');
    expect(mocks.warning).toHaveBeenCalled();
  });

  it('requires a page identifier before saving a pending title', async () => {
    await edit(inputs('分享宣传语，可留空').at(-1), '缺少标识');
    await click('保存配置');
    expect(mocks.saveConfig).not.toHaveBeenCalled();
    expect(mocks.warning).toHaveBeenCalled();
  });

  it('rejects duplicate page identifiers instead of discarding a row', async () => {
    await edit(inputs(pagePlaceholder)[1], 'page:1');
    await click('保存配置');
    expect(mocks.saveConfig).not.toHaveBeenCalled();
    expect(mocks.warning).toHaveBeenCalled();
  });
});
