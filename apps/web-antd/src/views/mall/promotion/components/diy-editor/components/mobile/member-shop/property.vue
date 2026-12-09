<script setup lang="ts">
import type { MemberShopProperty } from './config';

import { useVModel } from '@vueuse/core';
import {
  Card,
  Form,
  FormItem,
  Input,
  InputNumber,
  RadioButton,
  RadioGroup,
  Select,
  Slider,
  Switch,
} from 'ant-design-vue';

import ComponentContainerProperty from '../../component-container-property.vue';

defineOptions({ name: 'MemberShopProperty' });

const props = defineProps<{ modelValue: MemberShopProperty }>();
const emit = defineEmits(['update:modelValue']);
const formData = useVModel(props, 'modelValue', emit);
</script>

<template>
  <ComponentContainerProperty v-model="formData.style">
    <Form :label-col="{ span: 6 }" :wrapper-col="{ span: 18 }">
      <Card title="会员商城商品" class="property-group" :bordered="false">
        <FormItem label="标题">
          <Input v-model:value="formData.title" :maxlength="30" />
        </FormItem>
        <FormItem label="商品数量">
          <InputNumber
            v-model:value="formData.pageSize"
            :min="1"
            :max="50"
            :precision="0"
            class="w-full"
          />
        </FormItem>
        <FormItem label="商品排序">
          <Select
            v-model:value="formData.sortType"
            :options="[
              { label: '综合推荐', value: 'default' },
              { label: '最新上架', value: 'latest' },
              { label: '销量优先', value: 'sales' },
              { label: '价格升序', value: 'priceAsc' },
              { label: '价格降序', value: 'priceDesc' },
            ]"
          />
        </FormItem>
        <FormItem label="商品布局">
          <RadioGroup v-model:value="formData.layoutType">
            <RadioButton value="twoCol">双列</RadioButton>
            <RadioButton value="threeCol">三列</RadioButton>
            <RadioButton value="horizSwiper">横滑</RadioButton>
          </RadioGroup>
        </FormItem>
        <FormItem label="查看更多">
          <Switch v-model:checked="formData.showMore" />
        </FormItem>
      </Card>
      <Card title="卡片样式" class="property-group" :bordered="false">
        <FormItem label="卡片圆角">
          <Slider v-model:value="formData.borderRadiusTop" :min="0" :max="24" />
        </FormItem>
        <FormItem label="卡片下圆角">
          <Slider
            v-model:value="formData.borderRadiusBottom"
            :min="0"
            :max="24"
          />
        </FormItem>
        <FormItem label="商品间距">
          <Slider v-model:value="formData.space" :min="0" :max="24" />
        </FormItem>
      </Card>
    </Form>
  </ComponentContainerProperty>
</template>
