<script lang="ts" setup>
import type { VxeGridProps } from '#/adapter/vxe-table';
import type { MallCouponTemplateApi } from '#/api/mall/promotion/coupon/couponTemplate';

import { ref } from 'vue';

import { useVbenModal } from '@vben/common-ui';
import { CouponTemplateTakeTypeEnum } from '@vben/constants';

import {
  Alert,
  Button,
  Form,
  FormItem,
  Input,
  message,
  Select,
} from 'ant-design-vue';

import { TableAction, useVbenVxeGrid } from '#/adapter/vxe-table';
import {
  getCouponSendBatch,
  previewCouponSend,
  submitCouponSend,
} from '#/api/mall/promotion/coupon/coupon';
import { getCouponTemplatePage } from '#/api/mall/promotion/coupon/couponTemplate';
import { getSimpleTagList } from '#/api/member/tag';

import SendConfirmation from './send-confirmation.vue';
import { useFormSchema, useGridColumns } from './send-form-data';
import { createCouponSendSession, parseMobileList } from './send-session';

const memberIds = ref('');
const mobileText = ref('');
const tagIds = ref<number[]>([]);
const tagOptions = ref<{ label: string; value: number }[]>([]);
const session = createCouponSendSession(
  {
    preview: previewCouponSend,
    read: getCouponSendBatch,
    submit: submitCouponSend,
  },
  sessionStorage,
);
const { state } = session;

async function handlePreview(row: MallCouponTemplateApi.CouponTemplate) {
  if (state.busy || state.uncertain) return;
  const userIds = [
    ...new Set(
      memberIds.value
        .split(/[\s,，]+/)
        .filter(Boolean)
        .map(Number),
    ),
  ];
  const { mobiles, invalid } = parseMobileList(mobileText.value);
  if (invalid.length > 0) {
    message.warning(`请修正无效手机号（${invalid.length} 项）`);
    return;
  }
  if (userIds.some((id) => !Number.isSafeInteger(id) || id <= 0)) {
    message.warning('请输入有效的会员编号');
    return;
  }
  if (
    userIds.length === 0 &&
    mobiles.length === 0 &&
    tagIds.value.length === 0
  ) {
    message.warning('请至少添加一个发放对象');
    return;
  }
  await session.preview({
    templateId: row.id,
    userIds,
    mobiles,
    tagIds: tagIds.value,
  });
}

async function refreshBatch() {
  state.batch ? await session.recover(state.batch.id) : await session.restore();
}

const [Grid] = useVbenVxeGrid({
  formOptions: {
    schema: useFormSchema(),
  },
  gridOptions: {
    columns: useGridColumns(),
    height: 500,
    keepSource: true,
    proxyConfig: {
      ajax: {
        query: async ({ page }, formValues) => {
          return await getCouponTemplatePage({
            pageNo: page.currentPage,
            pageSize: page.pageSize,
            ...formValues,
            canTakeTypes: [CouponTemplateTakeTypeEnum.USER.type],
          });
        },
      },
    },
    rowConfig: {
      keyField: 'id',
      isHover: true,
    },
    toolbarConfig: {
      refresh: true,
      search: true,
    },
  } as VxeGridProps<MallCouponTemplateApi.CouponTemplate>,
});

const [Modal, modalApi] = useVbenModal<{ userIds?: number[] }>({
  async onOpenChange(open) {
    if (!open) return;
    memberIds.value = modalApi.getData()?.userIds?.join(', ') ?? '';
    mobileText.value = '';
    tagIds.value = [];
    session.cancel();
    if (state.uncertain) void session.restore().catch(() => {});
    const tags = await getSimpleTagList();
    tagOptions.value = tags.flatMap(({ id, name }) =>
      id === null || id === undefined ? [] : [{ label: name, value: id }],
    );
  },
  showCancelButton: false,
  showConfirmButton: false,
});
</script>

<template>
  <Modal title="指定发放普通优惠券" class="w-2/3">
    <SendConfirmation
      v-if="state.batch"
      :allow-discard="false"
      :batch="state.batch"
      :busy="state.busy"
      :uncertain="state.uncertain"
      @cancel="session.cancel()"
      @confirm="session.confirm()"
      @recover="refreshBatch"
    />
    <Alert
      v-else-if="state.uncertain"
      type="warning"
      message="上次发放结果待确认"
    >
      <template #action>
        <Button size="small" :loading="state.busy" @click="refreshBatch">
          查询批次结果
        </Button>
      </template>
    </Alert>
    <Form
      v-show="!state.batch && !state.uncertain"
      layout="vertical"
      class="mb-2"
    >
      <FormItem label="会员编号">
        <Input.TextArea
          v-model:value="memberIds"
          placeholder="多个编号用逗号或换行分隔"
        />
      </FormItem>
      <FormItem label="手机号">
        <Input.TextArea
          v-model:value="mobileText"
          placeholder="多个手机号用逗号或换行分隔"
        />
      </FormItem>
      <FormItem label="会员标签">
        <Select
          v-model:value="tagIds"
          :options="tagOptions"
          mode="multiple"
          option-filter-prop="label"
        />
      </FormItem>
    </Form>
    <Grid v-show="!state.batch && !state.uncertain">
      <template #toolbar-tools>
        <span>每位匹配会员发放一张券</span>
      </template>
      <template #actions="{ row }">
        <TableAction
          :actions="[
            {
              label: '预检发放',
              type: 'link',
              auth: ['promotion:coupon:send'],
              onClick: () => handlePreview(row),
            },
          ]"
        />
      </template>
    </Grid>
  </Modal>
</template>
