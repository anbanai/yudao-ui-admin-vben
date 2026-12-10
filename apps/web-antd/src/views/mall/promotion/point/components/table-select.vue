<!-- 积分商城活动选择弹窗组件 -->
<script lang="ts" setup>
import type { VxeGridProps, VxeTableInstance } from '#/adapter/vxe-table';
import type { MallPointActivityApi } from '#/api/mall/promotion/point';

import { computed } from 'vue';

import { useVbenModal } from '@vben/common-ui';
import { CommonStatusEnum, DICT_TYPE } from '@vben/constants';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import { getPointActivityPage } from '#/api/mall/promotion/point';

interface PointTableSelectProps {
  multiple?: boolean; // 是否单选：true - checkbox；false - radio
}

const props = withDefaults(defineProps<PointTableSelectProps>(), {
  multiple: false,
});

const emit = defineEmits<{
  change: [
    activity:
      | MallPointActivityApi.PointActivity
      | MallPointActivityApi.PointActivity[],
  ];
}>();

/** 单选：处理选中变化 */
function handleRadioChange() {
  const selectedRow =
    gridApi.grid.getRadioRecord() as MallPointActivityApi.PointActivity;
  if (selectedRow) {
    emit('change', selectedRow);
    modalApi.close();
  }
}

/** 计算已兑换数量 */
const getRedeemedQuantity = (row: MallPointActivityApi.PointActivity) =>
  (row.totalStock || 0) - (row.stock || 0);

/** 表格列配置 */
const gridColumns = computed<VxeGridProps['columns']>(() => {
  const columns: VxeGridProps['columns'] = [];
  if (props.multiple) {
    columns.push({ type: 'checkbox', width: 55 });
  } else {
    columns.push({ type: 'radio', width: 55 });
  }
  columns.push(
    {
      field: 'id',
      title: '活动编号',
      minWidth: 100,
      align: 'center',
    },
    {
      field: 'picUrl',
      title: '商品图片',
      width: 100,
      align: 'center',
      cellRender: {
        name: 'CellImage',
      },
    },
    {
      field: 'spuName',
      title: '商品标题',
      minWidth: 200,
    },
    {
      field: 'marketPrice',
      title: '原价',
      minWidth: 100,
      align: 'center',
      formatter: ({ cellValue }) => {
        return `¥${(cellValue / 100).toFixed(2)}`;
      },
    },
    {
      field: 'status',
      title: '活动状态',
      minWidth: 100,
      align: 'center',
      cellRender: {
        name: 'CellDict',
        props: { type: DICT_TYPE.COMMON_STATUS },
      },
    },
    {
      field: 'stock',
      title: '库存',
      minWidth: 80,
      align: 'center',
    },
    {
      field: 'totalStock',
      title: '总库存',
      minWidth: 80,
      align: 'center',
    },
    {
      field: 'redeemedQuantity',
      title: '已兑换数量',
      minWidth: 100,
      align: 'center',
      formatter: ({ row }) => getRedeemedQuantity(row),
    },
    {
      field: 'createTime',
      title: '创建时间',
      width: 180,
      align: 'center',
      formatter: 'formatDateTime',
    },
  );
  return columns;
});

const [Grid, gridApi] = useVbenVxeGrid({
  gridOptions: {
    columns: gridColumns.value,
    height: 500,
    border: true,
    checkboxConfig: {
      reserve: true,
    },
    radioConfig: {
      reserve: true,
    },
    rowConfig: {
      keyField: 'id',
      isHover: true,
    },
    proxyConfig: {
      ajax: {
        async query({ page }: any) {
          return await getPointActivityPage({
            pageNo: page.currentPage,
            pageSize: page.pageSize,
            status: CommonStatusEnum.ENABLE,
          });
        },
      },
    },
  },
  gridEvents: {
    initRendered: ({ $table }: { $table: VxeTableInstance }) => {
      const data = modalApi.getData();
      if (props.multiple && Array.isArray(data)) {
        // 同时恢复其他页的已选活动，分页时由表格按活动编号回显。
        void $table.setCheckboxRow(data, true);
      } else if (!props.multiple && data && !Array.isArray(data)) {
        void $table.setRadioRow(data);
      }
    },
    radioChange: handleRadioChange,
  },
});

const [Modal, modalApi] = useVbenModal({
  destroyOnClose: true,
  showConfirmButton: props.multiple, // 特殊：radio 单选情况下，走 handleRadioChange 处理。
  onConfirm: () => {
    const selectedRows = [
      ...gridApi.grid.getCheckboxReserveRecords(),
      ...gridApi.grid.getCheckboxRecords(),
    ] as MallPointActivityApi.PointActivity[];
    emit('change', selectedRows);
    modalApi.close();
  },
});

/** 对外暴露的方法 */
defineExpose({
  open: (
    data?:
      | MallPointActivityApi.PointActivity
      | MallPointActivityApi.PointActivity[],
  ) => {
    modalApi.setData(data).open();
  },
});
</script>

<template>
  <Modal title="选择积分商品" class="w-[950px]">
    <Grid />
  </Modal>
</template>
