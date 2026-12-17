<script lang="ts" setup>
import type { MallDeliveryExpressTemplateApi } from '#/api/mall/trade/delivery/expressTemplate';
import type { SystemAreaApi } from '#/api/system/area';

import { computed, nextTick, ref, watch } from 'vue';

import { isNonNegativeNumber, isPositiveNumber } from '@vben/utils';

import { InputNumber } from 'ant-design-vue';

import { TableAction, useVbenVxeGrid } from '#/adapter/vxe-table';

import { CHARGE_MODE_TITLE_MAP, useChargesColumns } from '../data';
import AreaPicker from './area-picker.vue';

interface Props {
  items?: MallDeliveryExpressTemplateApi.DeliveryExpressTemplateCharge[];
  chargeMode?: number;
  areaTree?: SystemAreaApi.Area[];
}

const props = withDefaults(defineProps<Props>(), {
  items: () => [],
  chargeMode: 1,
  areaTree: () => [],
});

const emit = defineEmits(['update:items']);

const tableData = ref<any[]>([]);
let sequence = 0;

function emitItems() {
  emit(
    'update:items',
    tableData.value.map(({ seq: _seq, ...item }) => item),
  );
}

function updateAreas(row: any, ids: number[]) {
  row.areaIds = ids;
  handleRowChange(row);
}
const columnTitle = computed(() => CHARGE_MODE_TITLE_MAP[props.chargeMode]);

/** 表格配置 */
const [Grid, gridApi] = useVbenVxeGrid({
  gridOptions: {
    columns: useChargesColumns(props.chargeMode),
    data: tableData.value,
    minHeight: 200,
    autoResize: true,
    border: true,
    rowConfig: {
      keyField: 'seq',
      isHover: true,
    },
    pagerConfig: {
      enabled: false,
    },
    toolbarConfig: {
      enabled: false,
    },
  },
});

/** 监听外部传入的数据 */
watch(
  () => props.items,
  async (items) => {
    if (!items) {
      return;
    }
    tableData.value = items.map((item) => ({ ...item, seq: ++sequence }));
    await nextTick();
    await gridApi.grid.reloadData(tableData.value);
  },
  {
    immediate: true,
  },
);

/** 监听计费方式变化 */
watch(
  () => props.chargeMode,
  () => {
    const columns = useChargesColumns(props.chargeMode);
    if (gridApi.grid && columns) {
      gridApi.grid.reloadColumn(columns);
    }
  },
);

/** 处理新增 */
function handleAdd() {
  const newRow = {
    seq: ++sequence,
    areaIds: [],
    startCount: undefined,
    startPrice: undefined,
    extraCount: undefined,
    extraPrice: undefined,
  };
  tableData.value.push(newRow);
  emitItems();
}

/** 处理删除 */
function handleDelete(row: any) {
  const index = tableData.value.findIndex((item) => item.seq === row.seq);
  if (index !== -1) {
    tableData.value.splice(index, 1);
  }
  emitItems();
}

/** 处理行数据变更 */
function handleRowChange(row: any) {
  const index = tableData.value.findIndex((item) => item.seq === row.seq);
  if (index === -1) {
    tableData.value.push(row);
  } else {
    tableData.value[index] = row;
  }
  emitItems();
}

/** 表单校验 */
function validate() {
  for (let i = 0; i < tableData.value.length; i++) {
    const item = tableData.value[i];
    if (!item.areaIds || item.areaIds.length === 0) {
      throw new Error(`运费设置第 ${i + 1} 行：区域不能为空`);
    }
    if (!isPositiveNumber(item.startCount)) {
      throw new Error(
        `运费设置第 ${i + 1} 行：${columnTitle.value?.startCountTitle}必须大于 0`,
      );
    }
    if (!isNonNegativeNumber(item.startPrice)) {
      throw new Error(`运费设置第 ${i + 1} 行：运费不能小于 0`);
    }
    if (!isPositiveNumber(item.extraCount)) {
      throw new Error(
        `运费设置第 ${i + 1} 行：${columnTitle.value?.extraCountTitle}必须大于 0`,
      );
    }
    if (!isNonNegativeNumber(item.extraPrice)) {
      throw new Error(`运费设置第 ${i + 1} 行：续费不能小于 0`);
    }
  }
}

defineExpose({
  validate,
});
</script>

<template>
  <Grid class="w-full">
    <template #areaIds="{ row }">
      <AreaPicker
        :areas="areaTree"
        :value="row.areaIds"
        :occupied="
          tableData
            .filter((item) => item.seq !== row.seq)
            .flatMap((item) => item.areaIds)
        "
        @change="(ids) => updateAreas(row, ids)"
      />
    </template>
    <template #startCount="{ row }">
      <InputNumber
        v-model:value="row.startCount"
        :min="chargeMode === 1 ? 1 : 0"
        @change="handleRowChange(row)"
      />
    </template>
    <template #startPrice="{ row }">
      <InputNumber
        v-model:value="row.startPrice"
        :min="0"
        :precision="2"
        @change="handleRowChange(row)"
      />
    </template>
    <template #extraCount="{ row }">
      <InputNumber
        v-model:value="row.extraCount"
        :min="chargeMode === 1 ? 1 : 0"
        @change="handleRowChange(row)"
      />
    </template>
    <template #extraPrice="{ row }">
      <InputNumber
        v-model:value="row.extraPrice"
        :min="0"
        :precision="2"
        @change="handleRowChange(row)"
      />
    </template>
    <template #actions="{ row }">
      <TableAction
        :actions="[
          {
            label: '删除',
            type: 'link',
            danger: true,
            popConfirm: {
              title: '确认删除该区域吗？',
              confirm: handleDelete.bind(null, row),
            },
          },
        ]"
      />
    </template>
    <template #bottom>
      <div class="mt-2 text-sm text-gray-500">
        仅配送至运费或包邮规则覆盖的地区。请同时检查两类规则，未覆盖的地区将无法提交快递订单。
      </div>
      <TableAction
        class="mt-2 flex justify-center"
        :actions="[
          {
            label: '指定可配送区域和运费',
            type: 'default',
            onClick: handleAdd,
          },
        ]"
      />
    </template>
  </Grid>
</template>
