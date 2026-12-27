<script lang="ts" setup>
import type { UploadRequestOption } from 'ant-design-vue/lib/vc-upload/interface';

import type { MerchantWorkbenchApi } from '#/api/merchant/workbench';

import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import { Page } from '@vben/common-ui';

import {
  Card as ACard,
  Alert,
  Button,
  Descriptions,
  Input,
  message,
  Modal,
  Upload,
} from 'ant-design-vue';

import {
  getMerchantShopProfile,
  updateMerchantShopProfile,
  uploadMerchantShopLogo,
} from '#/api/merchant/workbench';
import { getProductImageValidationError } from '#/components/upload/policy';

const router = useRouter();
const loading = ref(true);
const profile = ref<MerchantWorkbenchApi.ShopProfile>();
const editingLogo = ref(false);
const editingDescription = ref(false);
const saving = ref(false);
const logoUrl = ref('');
const uploadingLogo = ref(false);
const canSaveLogo = computed(
  () =>
    !uploadingLogo.value &&
    !!logoUrl.value &&
    logoUrl.value !== profile.value?.logoUrl,
);
const description = ref('');

async function load() {
  loading.value = true;
  try {
    profile.value = await getMerchantShopProfile();
  } catch {
    profile.value = undefined;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function openLogoEditor() {
  logoUrl.value = profile.value?.logoUrl || '';
  editingLogo.value = true;
}

function openDescriptionEditor() {
  description.value = profile.value?.description || '';
  editingDescription.value = true;
}

function beforeLogoUpload(file: File) {
  const error = getProductImageValidationError(file.name, file.size);
  if (error) {
    message.error(error);
    return Upload.LIST_IGNORE;
  }
  return true;
}

async function uploadLogo(option: UploadRequestOption) {
  uploadingLogo.value = true;
  try {
    logoUrl.value = await uploadMerchantShopLogo(option.file as File);
    option.onSuccess?.(logoUrl.value);
  } catch (error) {
    logoUrl.value = profile.value?.logoUrl || '';
    option.onError?.(error as Error);
    message.error('店铺 Logo 上传失败');
  } finally {
    uploadingLogo.value = false;
  }
}

async function saveProfile(field: 'description' | 'logoUrl') {
  if (!profile.value || saving.value) return;
  if (field === 'logoUrl' && !canSaveLogo.value) return;

  saving.value = true;
  try {
    const updatedProfile = {
      ...profile.value,
      ...(field === 'description'
        ? { description: description.value }
        : { logoUrl: logoUrl.value }),
    };
    await updateMerchantShopProfile(updatedProfile);
    profile.value = updatedProfile;
    editingLogo.value = false;
    editingDescription.value = false;
    message.success('店铺资料已更新');
  } catch {
    message.error('店铺资料保存失败，请重试');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <Page auto-content-height>
    <ACard title="店铺资料" :loading="loading" class="profile-card">
      <Descriptions v-if="profile" :column="1" size="small">
        <Descriptions.Item label="店铺名称">
          {{ profile.storeName || '—' }}
        </Descriptions.Item>
        <Descriptions.Item label="店铺 Logo">
          <img
            v-if="profile.logoUrl"
            :src="profile.logoUrl"
            alt="店铺 Logo"
            class="size-16 object-contain"
          />
          <span v-else>未设置</span>
          <Button class="ml-4" size="small" @click="openLogoEditor">
            修改店铺 Logo
          </Button>
        </Descriptions.Item>
        <Descriptions.Item label="店铺简介">
          {{ profile.description || '未设置' }}
          <Button class="ml-4" size="small" @click="openDescriptionEditor">
            修改店铺简介
          </Button>
        </Descriptions.Item>
      </Descriptions>
      <Alert v-else-if="!loading" type="error" message="店铺资料加载失败">
        <template #action>
          <Button size="small" @click="load">重试</Button>
        </template>
      </Alert>
    </ACard>
    <Modal
      v-model:open="editingLogo"
      title="修改店铺 Logo"
      :confirm-loading="saving"
      :ok-button-props="{ disabled: !canSaveLogo }"
      @ok="saveProfile('logoUrl')"
    >
      <div class="flex flex-col gap-4">
        <img
          v-if="logoUrl"
          :src="logoUrl"
          alt="店铺 Logo 预览"
          class="size-24 object-contain"
        />
        <Upload
          accept=".jpg,.jpeg,.png,.bmp,.webp"
          :disabled="uploadingLogo || saving"
          :before-upload="beforeLogoUpload"
          :custom-request="(option: UploadRequestOption) => uploadLogo(option)"
          :show-upload-list="false"
        >
          <Button :loading="uploadingLogo">上传 Logo</Button>
        </Upload>
      </div>
    </Modal>
    <Modal
      v-model:open="editingDescription"
      title="修改店铺简介"
      :confirm-loading="saving"
      @ok="saveProfile('description')"
    >
      <Input.TextArea
        v-model:value="description"
        :maxlength="512"
        :rows="4"
        show-count
      />
    </Modal>
    <ACard
      v-if="
        router
          .resolve('/merchant/sf-settings')
          .matched.some((item) => item.path === '/merchant/sf-settings')
      "
      title="物流设置"
      class="profile-card"
    >
      <RouterLink to="/merchant/sf-settings">顺丰发货设置</RouterLink>
    </ACard>
  </Page>
</template>

<style scoped>
.profile-card {
  max-width: 720px;
  margin: 24px auto;
}
</style>
