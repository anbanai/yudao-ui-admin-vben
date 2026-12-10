<script setup lang="ts">
import type { NewcomerCouponProperty } from './config';

import type { MallCouponTemplateApi } from '#/api/mall/promotion/coupon/couponTemplate';

import { ref } from 'vue';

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
    message.error('请选择且仅选择一个新人券模板');
    return;
  }
  const template = await getCouponTemplate(rows[0]!.id);
  if (
    !template ||
    template.status !== 0 ||
    template.takeType !== 1 ||
    !template.newcomerOnly
  ) {
    message.error('请选择已启用的直接领取模板，并开启“首页新人券”');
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
        message="仅向已确认无下单记录的会员展示。微信回访用户可静默识别，领取时校验登录和会员等级。"
        class="mb-3"
      />
      <FormItem
        label="新人券模板"
        extra="请在「样式 → 组件背景 → 图片」上传完整券面图，并在图片右侧为领取按钮留白。"
      >
        <p>模板编号：{{ data.templateId ?? '未配置' }}</p>
        <div><Button @click="select?.open()">选择模板</Button></div>
        <div>
          <Button @click="data.templateId = undefined">清空模板</Button>
        </div>
      </FormItem>
    </Form>
    <CouponSelect
      ref="select"
      :take-type="1"
      :newcomer-only="true"
      @change="choose"
    />
  </ComponentContainerProperty>
</template>
