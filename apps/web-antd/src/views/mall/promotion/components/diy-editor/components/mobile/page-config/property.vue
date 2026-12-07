<script setup lang="ts">
import type { PageConfigProperty } from './config';

import { computed } from 'vue';

import { useVModel } from '@vueuse/core';
import {
  Form,
  FormItem,
  Input,
  Select,
  Switch,
  Textarea,
} from 'ant-design-vue';
import draggable from 'vuedraggable';

import UploadImg from '#/components/upload/image-upload.vue';
import ColorInput from '#/views/mall/promotion/components/color-input/index.vue';

/** 导航栏属性面板 */
defineOptions({ name: 'PageConfigProperty' });

const props = defineProps<{ modelValue: PageConfigProperty }>();

const emit = defineEmits(['update:modelValue']);

const formData = useVModel(props, 'modelValue', emit);
const memberCenter = computed(() => formData.value?.memberCenter);
</script>

<template>
  <Form :model="formData" :label-col="{ span: 6 }" :wrapper-col="{ span: 18 }">
    <FormItem label="页面描述" name="description">
      <Textarea
        v-model:value="formData!.description"
        placeholder="用户通过微信分享给朋友时，会自动显示页面描述"
        :rows="3"
      />
    </FormItem>
    <FormItem label="背景颜色" name="backgroundColor">
      <ColorInput v-model="formData!.backgroundColor" />
    </FormItem>
    <FormItem label="背景图片" name="backgroundImage">
      <UploadImg
        v-model="formData!.backgroundImage"
        :limit="1"
        :show-description="false"
      >
        <!-- TODO @芋艿：这里不提示；是不是组件得封装下；-->
        <template #tip>建议宽度 750px</template>
      </UploadImg>
    </FormItem>
    <template v-if="memberCenter">
      <FormItem label="头像区背景">
        <UploadImg
          v-model="memberCenter.profileBackground"
          :limit="1"
          :show-description="false"
        />
      </FormItem>
      <FormItem label="注册权益横幅">
        <UploadImg
          v-model="memberCenter.registerBanner"
          :limit="1"
          :show-description="false"
        />
      </FormItem>
      <FormItem label="快捷入口">
        <draggable
          v-model="memberCenter.shortcuts"
          item-key="key"
          handle=".shortcut-drag-handle"
          class="space-y-3"
        >
          <template #item="{ element }">
            <div class="rounded border border-neutral-200 p-3">
              <div class="mb-2 flex items-center justify-between">
                <span class="shortcut-drag-handle cursor-move">{{
                  element.title || element.key
                }}</span>
                <Switch
                  v-model:checked="element.visible"
                  checked-children="显示"
                  un-checked-children="隐藏"
                />
              </div>
              <Input
                v-model:value="element.title"
                class="mb-2"
                placeholder="入口文案"
              />
              <Select v-model:value="element.section" class="mb-2 w-full">
                <Select.Option value="member">会员快捷区</Select.Option>
                <Select.Option value="order">我的订单</Select.Option>
                <Select.Option value="app">我的应用</Select.Option>
              </Select>
              <Input
                v-model:value="element.path"
                class="mb-2"
                placeholder="小程序页面路径"
              />
              <UploadImg
                v-model="element.icon"
                :limit="1"
                :show-description="false"
              />
            </div>
          </template>
        </draggable>
      </FormItem>
    </template>
  </Form>
</template>
