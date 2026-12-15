<script setup lang="ts">
import type { NewcomerCouponProperty } from './config';

import type { MallCouponTemplateApi } from '#/api/mall/promotion/coupon/couponTemplate';

import { ref } from 'vue';

import { CouponTemplateTakeTypeEnum } from '@vben/constants';

import { useVModel } from '@vueuse/core';
import { Alert, Button, Form, FormItem, message } from 'ant-design-vue';

import { getCouponTemplate } from '#/api/mall/promotion/coupon/couponTemplate';
import CouponSelect from '#/views/mall/promotion/coupon/components/select.vue';

import ComponentContainerProperty from '../../component-container-property.vue';
const props = defineProps<{ modelValue: NewcomerCouponProperty }>();
const emit = defineEmits(['update:modelValue']);
const data = useVModel(props, 'modelValue', emit);
const select = ref<InstanceType<typeof CouponSelect>>();
async function choose(rows: MallCouponTemplateApi.CouponTemplate[]) {
  if (rows.length !== 1) {
    message.error('请选择一个新人专区券模板');
    return;
  }
  const template = await getCouponTemplate(rows[0]!.id);
  if (
    !template ||
    template.status !== 0 ||
    (template.takeType !== CouponTemplateTakeTypeEnum.REGISTER.type &&
      template.takeType !== CouponTemplateTakeTypeEnum.USER.type)
  ) {
    message.error('请选择已启用的新人券或普通优惠券');
    return;
  }
  data.value.templateId = template.id;
}
</script>
<template>
  <ComponentContainerProperty v-model="data.style">
    <Form layout="vertical">
      <Alert
        type="info"
        message="新人券展示「注册即送，无需领取」。普通优惠券可主动领取，领取资格沿用模板设置。"
        class="mb-3"
      />
      <FormItem
        label="新人专区券模板"
        extra="请上传完整券面图。普通券请在图片右侧为领取按钮留白。"
      >
        <p>模板编号：{{ data.templateId ?? '未配置' }}</p>
        <div><Button @click="select?.open()">选择模板</Button></div>
        <div>
          <Button @click="data.templateId = undefined">清空模板</Button>
        </div>
      </FormItem>
    </Form>
    <CouponSelect ref="select" newcomer-zone @change="choose" />
  </ComponentContainerProperty>
</template>
