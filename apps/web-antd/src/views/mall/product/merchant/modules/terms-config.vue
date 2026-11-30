<script lang="ts" setup>
import type { MerchantApplicationTerms } from '#/api/mall/product/merchant/application-contract';

import { onMounted, reactive, ref } from 'vue';

import {
  Alert as AAlert,
  Button as AButton,
  Form as AForm,
  FormItem as AFormItem,
  Input as AInput,
  Space as ASpace,
  message,
} from 'ant-design-vue';

import {
  getAdminMerchantApplicationTerms,
  publishMerchantApplicationTerms,
  uploadMerchantApplicationTermsPdf,
} from '#/api/mall/product/merchant';

const documents = [
  { label: '商家服务协议', version: 'agreementVersion', url: 'agreementUrl' },
  {
    label: '隐私政策',
    version: 'privacyPolicyVersion',
    url: 'privacyPolicyUrl',
  },
] as const;

const form = reactive({
  agreementVersion: '',
  agreementUrl: '',
  privacyPolicyVersion: '',
  privacyPolicyUrl: '',
});
const current = ref<MerchantApplicationTerms>();
const loading = ref(false);
const loadFailed = ref(false);
const saving = ref(false);
const uploading = ref<string>();

function setCurrent(terms: MerchantApplicationTerms) {
  current.value = terms;
  for (const { version, url } of documents) {
    form[version] = terms[version] ?? '';
    form[url] = terms[url] ?? '';
  }
}

async function load() {
  loading.value = true;
  try {
    setCurrent(await getAdminMerchantApplicationTerms());
    loadFailed.value = false;
  } catch {
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

async function upload(event: Event, url: (typeof documents)[number]['url']) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file || uploading.value) return;
  if (!/\.pdf$/i.test(file.name) || file.size > 10 * 1024 * 1024) {
    message.warning('请选择不超过 10 MB 的 PDF 文件');
    return;
  }
  uploading.value = url;
  try {
    form[url] = await uploadMerchantApplicationTermsPdf(file);
    message.success('文件已上传，确认版本号后即可发布');
  } finally {
    uploading.value = undefined;
  }
}

async function publish() {
  if (saving.value || uploading.value || !current.value) return;
  if (
    documents.some(
      ({ version, url }) => !form[version].trim() || !form[url].trim(),
    )
  ) {
    message.warning('请填写两份文件的版本号与链接');
    return;
  }
  saving.value = true;
  try {
    setCurrent(
      await publishMerchantApplicationTerms({
        ...form,
        expectedRevision: current.value.revision ?? 0,
      }),
    );
    message.success('入驻协议已发布');
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="max-w-3xl p-4">
    <AAlert v-if="loadFailed" message="入驻协议加载失败" type="error" show-icon>
      <template #action>
        <AButton size="small" :loading="loading" @click="load">
重新加载
</AButton>
      </template>
    </AAlert>
    <p v-else-if="loading" role="status">正在加载入驻协议…</p>
    <template v-else-if="current">
      <AAlert
        class="mb-4"
        :type="current.available ? 'success' : 'warning'"
        :message="
          current.available
            ? `当前生效版本：商家服务协议 ${current.agreementVersion}，隐私政策 ${current.privacyPolicyVersion}`
            : '尚未发布完整的入驻协议，商家可直接提交申请'
        "
        show-icon
      />
      <p class="mb-4">
        上传 PDF 或填写商家可访问的长期链接。更换文件时请使用新版本号。
      </p>
      <AForm :model="form" layout="vertical" @finish="publish">
        <fieldset
          v-for="{ label, version, url } in documents"
          :key="url"
          class="mb-4"
        >
          <legend class="mb-2 font-medium">{{ label }}</legend>
          <AFormItem label="版本号" :html-for="version" required>
            <AInput
              :id="version"
              v-model:value="form[version]"
              :maxlength="64"
              :disabled="saving"
            />
          </AFormItem>
          <AFormItem label="文件链接" :html-for="url" required>
            <AInput
              :id="url"
              v-model:value="form[url]"
              :maxlength="2048"
              placeholder="HTTPS 链接或站内路径"
              :disabled="saving"
            />
          </AFormItem>
          <ASpace wrap>
            <input
              type="file"
              accept=".pdf,application/pdf"
              :aria-label="`上传${label} PDF`"
              :disabled="saving || !!uploading"
              @change="upload($event, url)"
            />
            <span v-if="uploading === url" role="status">正在上传…</span>
            <a
              v-if="current[url] && current.available"
              :href="current[url]"
              rel="noopener noreferrer"
              target="_blank"
            >
              查看已发布文件
            </a>
          </ASpace>
        </fieldset>
        <AButton
          type="primary"
          html-type="submit"
          :disabled="!!uploading"
          :loading="saving"
        >
          发布入驻协议
        </AButton>
      </AForm>
    </template>
  </div>
</template>
