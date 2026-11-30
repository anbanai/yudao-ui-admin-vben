<script lang="ts" setup>
import { computed } from 'vue';

import { useAccess } from '@vben/access';
import { Page } from '@vben/common-ui';

import { TabPane as ATabPane, Tabs as ATabs } from 'ant-design-vue';

import ApplicationReview from './modules/application-review.vue';
import BusinessTypeConfig from './modules/business-type-config.vue';
import TermsConfig from './modules/terms-config.vue';

const { hasAccessByCodes } = useAccess();
const canConfigure = computed(() =>
  hasAccessByCodes(['product:merchant:update']),
);
</script>

<template>
  <Page auto-content-height>
    <ATabs class="h-full" destroy-inactive-tab-pane>
      <ATabPane key="applications" tab="入驻审核">
        <ApplicationReview />
      </ATabPane>
      <ATabPane v-if="canConfigure" key="business-types" tab="经营类型配置">
        <BusinessTypeConfig />
      </ATabPane>
      <ATabPane v-if="canConfigure" key="terms" tab="入驻协议">
        <TermsConfig />
      </ATabPane>
    </ATabs>
  </Page>
</template>
