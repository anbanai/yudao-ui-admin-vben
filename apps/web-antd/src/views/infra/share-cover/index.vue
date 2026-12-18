<script lang="ts" setup>
import type { ShareCoverConfig } from '#/api/infra/share-cover';

import { onMounted, reactive, ref } from 'vue';

import { Page } from '@vben/common-ui';

import { Button, Form, FormItem, Input, message } from 'ant-design-vue';

import {
  getShareCoverConfig,
  saveShareCoverConfig,
} from '#/api/infra/share-cover';
import UploadImg from '#/components/upload/image-upload.vue';

const saving = ref(false);
const customPagePath = ref('');
const customPageTitle = ref('');
const customPageCover = ref('');
const form = reactive({
  default: '',
  defaultTitle: '',
  home: '',
  homeTitle: '',
  user: '',
  userTitle: '',
});
interface PageRow {
  id: number;
  cover: string;
  path: string;
  title: string;
}

let nextPageId = 0;
const pageRows = ref<PageRow[]>([]);

function parseConfig(config: ShareCoverConfig) {
  form.default = config.default || '';
  form.defaultTitle = config.defaultTitle || '';
  form.home = config.home || '';
  form.homeTitle = config.homeTitle || '';
  form.user = config.user || '';
  form.userTitle = config.userTitle || '';
  const pages = config.pages || {};
  const pageTitles = config.pageTitles || {};
  const paths = new Set([...Object.keys(pages), ...Object.keys(pageTitles)]);
  pageRows.value = [...paths].map((path) => ({
    id: nextPageId++,
    path,
    cover: pages[path] || '',
    title: pageTitles[path] || '',
  }));
}

async function load() {
  const result = await getShareCoverConfig();
  parseConfig(result);
}

function addPage() {
  const path = customPagePath.value.trim();
  const title = customPageTitle.value.trim();
  const cover = customPageCover.value.trim();
  if (!path || (!title && !cover)) {
    message.warning('请填写自定义页面标识，并配置宣传语或上传封面');
    return false;
  }
  if (pageRows.value.some((row) => row.path.trim() === path)) {
    message.warning('该页面标识已存在，请直接编辑已有配置');
    return false;
  }
  if (pageRows.value.length >= 100) {
    message.warning('自定义页面最多配置 100 项');
    return false;
  }
  pageRows.value.push({ id: nextPageId++, path, cover, title });
  customPagePath.value = '';
  customPageTitle.value = '';
  customPageCover.value = '';
  return true;
}

function removePage(id: number) {
  pageRows.value = pageRows.value.filter((row) => row.id !== id);
}

async function save() {
  if (
    (customPagePath.value || customPageTitle.value || customPageCover.value) &&
    !addPage()
  ) {
    return;
  }
  const rows = pageRows.value.map((row) => ({
    path: row.path.trim(),
    cover: row.cover.trim(),
    title: row.title.trim(),
  }));
  if (rows.some(({ path, cover, title }) => !path || (!cover && !title))) {
    message.warning('请为每个自定义页面填写标识，并配置宣传语或封面');
    return;
  }
  if (new Set(rows.map(({ path }) => path)).size !== rows.length) {
    message.warning('自定义页面标识不能重复');
    return;
  }
  saving.value = true;
  try {
    await saveShareCoverConfig({
      default: form.default.trim(),
      defaultTitle: form.defaultTitle.trim(),
      home: form.home.trim(),
      homeTitle: form.homeTitle.trim(),
      user: form.user.trim(),
      userTitle: form.userTitle.trim(),
      pages: Object.fromEntries(rows.map(({ path, cover }) => [path, cover])),
      pageTitles: Object.fromEntries(
        rows.map(({ path, title }) => [path, title]),
      ),
    });
    message.success('分享配置已保存，重新进入小程序后生效');
    await load();
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>

<template>
  <Page title="小程序分享配置" auto-content-height>
    <Form layout="vertical" class="mx-auto max-w-4xl rounded bg-background p-6">
      <p class="mb-5 text-sm text-muted-foreground">
        未单独配置的页面使用默认宣传语和封面。宣传语留空时会回退到默认宣传语或商城名称，商品页等已指定标题的页面优先使用其自身标题。
      </p>
      <FormItem label="默认分享宣传语">
        <Input
          v-model:value="form.defaultTitle"
          :maxlength="200"
          show-count
          placeholder="例如：发现一杯好茶"
        />
      </FormItem>
      <FormItem label="系统默认封面">
        <UploadImg
          v-model="form.default"
          :limit="1"
          :show-description="false"
        />
      </FormItem>
      <FormItem label="首页分享宣传语">
        <Input
          v-model:value="form.homeTitle"
          :maxlength="200"
          show-count
          placeholder="留空时使用默认分享宣传语"
        />
      </FormItem>
      <FormItem label="首页分享封面">
        <UploadImg v-model="form.home" :limit="1" :show-description="false" />
      </FormItem>
      <FormItem label="个人中心分享宣传语">
        <Input
          v-model:value="form.userTitle"
          :maxlength="200"
          show-count
          placeholder="留空时使用默认分享宣传语"
        />
      </FormItem>
      <FormItem label="个人中心分享封面">
        <UploadImg v-model="form.user" :limit="1" :show-description="false" />
      </FormItem>
      <FormItem label="自定义页面分享配置">
        <div
          v-for="row in pageRows"
          :key="row.id"
          class="mb-3 grid items-center gap-3 md:grid-cols-[12rem_minmax(0,1fr)_8rem_auto]"
        >
          <Input
            v-model:value="row.path"
            :maxlength="200"
            placeholder="页面标识，如 page:123"
          />
          <Input
            v-model:value="row.title"
            :maxlength="200"
            placeholder="分享宣传语，可留空"
          />
          <UploadImg v-model="row.cover" :limit="1" :show-description="false" />
          <Button danger @click="removePage(row.id)">移除</Button>
        </div>
        <div
          class="grid items-center gap-3 md:grid-cols-[12rem_minmax(0,1fr)_8rem_auto]"
        >
          <Input
            v-model:value="customPagePath"
            :maxlength="200"
            placeholder="页面标识，如 page:123"
          />
          <Input
            v-model:value="customPageTitle"
            :maxlength="200"
            placeholder="分享宣传语，可留空"
          />
          <UploadImg
            v-model="customPageCover"
            :limit="1"
            :show-description="false"
          />
          <Button @click="addPage">添加页面</Button>
        </div>
      </FormItem>
      <Button
        v-access:code="['infra:share-cover:save']"
        type="primary"
        :loading="saving"
        @click="save"
      >
        保存配置
      </Button>
    </Form>
  </Page>
</template>
