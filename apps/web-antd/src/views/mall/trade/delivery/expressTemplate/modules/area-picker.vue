<script setup lang="ts">
import type { TreeDataItem, TreeProps } from 'ant-design-vue/es/tree';

import type { AreaNode, Region } from './delivery-areas';

import { computed, ref, shallowRef } from 'vue';

import { Button, Checkbox, Modal, Tree } from 'ant-design-vue';

import { indexAreas } from './delivery-areas';

const props = defineProps<{
  areas: AreaNode[];
  occupied: number[];
  value: number[];
}>();
const emit = defineEmits<{ change: [value: number[]] }>();
const open = ref(false);
const expanded = shallowRef<Region>();
const selected = shallowRef(new Set<number>());
const regions = computed(() => indexAreas(props.areas));
const summary = computed(() =>
  props.value
    .map((id) => regions.value.byId.get(id)?.name ?? `#${id}`)
    .join('、'),
);
const unavailable = computed(() => {
  const taken = regions.value.expand(props.occupied);
  // 已有省级通用规则和市级特例允许原样保留。
  for (const id of regions.value.expand(props.value)) taken.delete(id);
  return taken;
});
const unknown = computed(() =>
  [...selected.value].filter((id) => !regions.value.byId.has(id)),
);
function start() {
  expanded.value = undefined;
  selected.value = regions.value.expand(props.value);
  open.value = true;
}
function status(ids: number[]) {
  const count = ids.filter((id) => selected.value.has(id)).length;
  return {
    checked: count === ids.length,
    indeterminate: count > 0 && count < ids.length,
    disabled: ids.every((id) => unavailable.value.has(id)),
  };
}
function toggle(ids: number[]) {
  const next = new Set(selected.value);
  const allowed = ids.filter((id) => !unavailable.value.has(id));
  const clear = allowed.every((id) => next.has(id));
  for (const id of allowed) {
    if (clear) next.delete(id);
    else next.add(id);
  }
  selected.value = next;
}
const checkTree: TreeProps['onCheck'] = (_keys, event) => {
  const region = regions.value.byId.get(Number(event.node.key));
  if (region) toggle(region.leaves);
};
function treeData(nodes: Region[]): TreeDataItem[] {
  return nodes.map(({ name, id, leaves, children }) => ({
    title: name,
    key: id,
    disabled: leaves.every((leaf) => unavailable.value.has(leaf)),
    children: treeData(children),
  }));
}
const subtree = computed(() => treeData(expanded.value?.children ?? []));
function save() {
  emit('change', regions.value.compact(selected.value, props.value));
  open.value = false;
}
</script>

<template>
  <div class="flex items-center gap-2">
    <span v-if="summary" class="min-w-0 flex-1 truncate" :title="summary">
      {{ summary }}
    </span>
    <Button type="link" size="small" :disabled="!areas.length" @click="start">
      {{ value.length ? '修改' : '选择配送区域' }}
    </Button>
  </div>
  <Modal
    v-model:open="open"
    title="选择配送区域"
    :width="880"
    :z-index="3000"
    :mask-closable="false"
    @ok="save"
  >
    <div class="max-h-[62vh] overflow-auto">
      <div v-if="occupied.length" class="mb-2 text-xs text-gray-500">
        同类规则中已分配的地区不可重复选择。
      </div>
      <div
        v-for="group in regions.sections"
        :key="group.name"
        class="area-group"
      >
        <Checkbox v-bind="status(group.leaves)" @change="toggle(group.leaves)">
          {{ group.name }}
        </Checkbox>
        <div
          class="grid flex-1 grid-cols-1 gap-y-3 sm:grid-cols-2 md:grid-cols-3"
        >
          <div
            v-for="area in group.items"
            :key="area.id"
            class="flex items-center"
          >
            <Checkbox
              v-bind="status(area.leaves)"
              @change="toggle(area.leaves)"
            >
              {{ area.name }}
            </Checkbox>
            <Button
              v-if="area.children.length"
              type="link"
              size="small"
              class="!px-0"
              :aria-label="`展开${area.name}`"
              @click="expanded = expanded === area ? undefined : area"
            >
              ({{ area.leaves.filter((id) => selected.has(id)).length }})
              {{ expanded === area ? '▴' : '▾' }}
            </Button>
          </div>
          <div
            v-if="expanded && group.items.includes(expanded)"
            class="col-span-full max-h-56 overflow-auto rounded border p-3"
          >
            <div class="mb-1 font-medium">{{ expanded.name }}</div>
            <Tree
              checkable
              :tree-data="subtree"
              :checked-keys="expanded.leaves.filter((id) => selected.has(id))"
              @check="checkTree"
            />
          </div>
        </div>
      </div>
      <Checkbox v-for="id in unknown" :key="id" checked @change="toggle([id])">
        历史区域 #{{ id }}
      </Checkbox>
    </div>
    <template #footer>
      <div class="flex items-center gap-3">
        <Checkbox v-bind="status(regions.all)" @change="toggle(regions.all)">
          全选
        </Checkbox>
        <span class="ml-auto text-gray-500">
          已选择 {{ selected.size }} 个区域
        </span>
        <Button @click="open = false">取消</Button>
        <Button type="primary" :disabled="!selected.size" @click="save">
          确定
        </Button>
      </div>
    </template>
  </Modal>
</template>

<style scoped>
.area-group {
  display: flex;
  align-items: flex-start;
  padding: 12px 0;
  border-bottom: 1px solid hsl(var(--border));
}

.area-group > :first-child {
  width: 96px;
  font-weight: 500;
}
</style>
