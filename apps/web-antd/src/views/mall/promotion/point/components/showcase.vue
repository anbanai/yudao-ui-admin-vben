<!-- 积分商城活动橱窗组件：用于展示和选择积分商城活动 -->
<script lang="ts" setup>
import type { MallPointActivityApi } from '#/api/mall/promotion/point';

import { computed, ref, watch } from 'vue';

import { IconifyIcon } from '@vben/icons';

import { Image, Spin, Tooltip } from 'ant-design-vue';

import { getPointActivityListByIds } from '#/api/mall/promotion/point';

import TableSelect from './table-select.vue';

interface PointShowcaseProps {
  modelValue?: number | number[];
  limit?: number;
  disabled?: boolean;
}

const props = withDefaults(defineProps<PointShowcaseProps>(), {
  modelValue: undefined,
  limit: Number.MAX_VALUE,
  disabled: false,
});

const emit = defineEmits(['update:modelValue', 'change']);

const pointActivityList = ref<MallPointActivityApi.PointActivity[]>([]); // 已选择的活动列表
const pointTableSelectRef = ref<InstanceType<typeof TableSelect>>(); // 活动选择表格组件引用
const selectionState = ref<'error' | 'loading' | 'ready'>('ready');
const retry = ref(0);
const isMultiple = computed(() => props.limit !== 1); // 是否为多选模式

/** 计算是否可以添加 */
const canAdd = computed(() => {
  if (props.disabled) {
    return false;
  }
  if (!props.limit) {
    return true;
  }
  return pointActivityList.value.length < props.limit;
});

/** 监听 modelValue 变化，加载活动详情 */
watch(
  [() => props.modelValue, retry],
  async ([newValue], _, onCleanup) => {
    let current = true;
    onCleanup(() => {
      current = false;
    });
    // oxlint-disable-next-line unicorn/no-nested-ternary
    const ids = Array.isArray(newValue) ? newValue : newValue ? [newValue] : [];
    selectionState.value = 'ready';
    if (ids.length === 0) {
      pointActivityList.value = [];
      return;
    }
    if (
      ids.length === pointActivityList.value.length &&
      ids.every((id, index) => pointActivityList.value[index]?.id === id)
    )
      return;
    selectionState.value = 'loading';
    try {
      const activities = await getPointActivityListByIds(ids);
      if (current) {
        pointActivityList.value = activities;
        selectionState.value = 'ready';
      }
    } catch {
      if (current) selectionState.value = 'error';
    }
  },
  { immediate: true },
);

/** 打开活动选择对话框 */
function handleOpenActivitySelect() {
  pointTableSelectRef.value?.open(pointActivityList.value);
}

/** 选择活动后触发 */
function handleActivitySelected(
  activities:
    | MallPointActivityApi.PointActivity
    | MallPointActivityApi.PointActivity[],
) {
  pointActivityList.value = Array.isArray(activities)
    ? activities
    : [activities];
  emitActivityChange();
}

/** 删除活动 */
function handleRemoveActivity(index: number) {
  pointActivityList.value.splice(index, 1);
  emitActivityChange();
}

/** 触发变更事件 */
function emitActivityChange() {
  if (props.limit === 1) {
    const activity =
      pointActivityList.value.length > 0 ? pointActivityList.value[0] : null;
    emit('update:modelValue', activity?.id || 0);
    emit('change', activity);
  } else {
    emit(
      'update:modelValue',
      pointActivityList.value.map((activity) => activity.id),
    );
    emit('change', pointActivityList.value);
  }
}
</script>

<template>
  <Spin v-if="selectionState === 'loading'" size="small" />
  <button v-else-if="selectionState === 'error'" type="button" @click="retry++">
    已选商品加载失败，点击重试
  </button>
  <div v-else class="flex flex-wrap items-center gap-2">
    <!-- 已选活动列表 -->
    <div
      v-for="(activity, index) in pointActivityList"
      :key="activity.id"
      class="relative h-[60px] w-[60px] overflow-hidden rounded-lg border border-dashed border-border"
    >
      <Tooltip :title="activity.spuName">
        <div class="relative h-full w-full">
          <Image
            :preview="true"
            :src="activity.picUrl"
            class="h-full w-full rounded-lg object-cover"
          />
          <!-- 删除按钮 -->
          <IconifyIcon
            v-if="!disabled"
            icon="lucide:x"
            class="absolute -right-2 -top-2 z-10 h-5 w-5 cursor-pointer text-red-500 hover:text-red-600"
            @click="handleRemoveActivity(index)"
          />
        </div>
      </Tooltip>
    </div>

    <!-- 添加活动按钮 -->
    <Tooltip v-if="canAdd" title="选择活动">
      <div
        class="flex h-[60px] w-[60px] cursor-pointer items-center justify-center rounded-lg border border-dashed border-border hover:border-blue-400"
        @click="handleOpenActivitySelect"
      >
        <IconifyIcon icon="lucide:plus" class="text-xl text-muted-foreground" />
      </div>
    </Tooltip>
  </div>

  <!-- 活动选择对话框 -->
  <TableSelect
    ref="pointTableSelectRef"
    :multiple="isMultiple"
    @change="handleActivitySelected"
  />
</template>
