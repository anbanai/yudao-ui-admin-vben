<script lang="ts" setup>
import type { VxeTableGridOptions } from '#/adapter/vxe-table';
import type { MallTradeReportApi } from '#/api/mall/trade/report';

import { computed, nextTick, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import { Page, SummaryCard } from '@vben/common-ui';
import { DICT_TYPE, TradeOrderStatusEnum } from '@vben/constants';
import { getDictOptions } from '@vben/hooks';
import { downloadFileFromBlobPart, fenToYuan } from '@vben/utils';

import { Button, Image, message, Modal, Space } from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import {
  exportReport,
  exportReportDetail,
  exportReportHistory,
  getPrintReport,
  getReportHistory,
  getReportHistoryPage,
  getReportPage,
  saveReportHistory,
} from '#/api/mall/trade/report';
import { getRangePickerDefaultProps } from '#/utils';

const route = useRoute();
const type = computed<MallTradeReportApi.ReportType>(() =>
  route.name === 'TradeReportReconciliation' ? 'reconciliation' : 'picking',
);
const title = computed(() => (type.value === 'picking' ? '备货单' : '对账单'));
const summary = ref<MallTradeReportApi.ReportPage>();
const relatedOrders = ref<MallTradeReportApi.Row>();
const historyOpen = ref(false);
const historyLoading = ref(false);
const historyRows = ref<MallTradeReportApi.History[]>([]);
const historyPageNo = ref(1);
const historyPageSize = ref(10);
const historyTotal = ref(0);
const historyDetailOpen = ref(false);
const historyDetail = ref<MallTradeReportApi.ReportPage>();
const historyDetailFilters = ref<string>();
const printRows = ref<MallTradeReportApi.Row[]>([]);
const printSummary = ref<MallTradeReportApi.ReportPage>();
const printOpen = ref(false);
const printTimeRange = ref('');
const printGeneratedAt = ref('');

function defaultStatuses(reportType: MallTradeReportApi.ReportType) {
  return reportType === 'picking'
    ? [TradeOrderStatusEnum.UNDELIVERED.status]
    : [
        TradeOrderStatusEnum.DELIVERED.status,
        TradeOrderStatusEnum.COMPLETED.status,
      ];
}

function getFormSchema(reportType: MallTradeReportApi.ReportType) {
  return [
    {
      fieldName: 'productName',
      label: '商品名称',
      component: 'Input',
      componentProps: { allowClear: true },
    },
    {
      fieldName: 'properties',
      label: '销售属性',
      component: 'Input',
      componentProps: { allowClear: true },
    },
    {
      fieldName: 'barCode',
      label: '商家编码',
      component: 'Input',
      componentProps: { allowClear: true },
    },
    {
      fieldName: 'logisticsNo',
      label: '物流单号',
      component: 'Input',
      componentProps: { allowClear: true },
    },
    {
      fieldName: 'statuses',
      label: '订单状态',
      component: 'Select',
      defaultValue: defaultStatuses(reportType),
      componentProps: {
        mode: 'multiple',
        options: getDictOptions(DICT_TYPE.TRADE_ORDER_STATUS, 'number'),
        allowClear: true,
      },
    },
    {
      fieldName: 'terminal',
      label: '订单来源',
      component: 'Select',
      componentProps: {
        options: getDictOptions(DICT_TYPE.TERMINAL, 'number'),
        allowClear: true,
      },
    },
    {
      fieldName: 'deliveryType',
      label: '配送方式',
      component: 'Select',
      componentProps: {
        options: getDictOptions(DICT_TYPE.TRADE_DELIVERY_TYPE, 'number'),
        allowClear: true,
      },
    },
    {
      fieldName: 'dateTime',
      label: reportType === 'picking' ? '付款时间' : '发货时间',
      component: 'RangePicker',
      componentProps: { ...getRangePickerDefaultProps(), allowClear: true },
    },
  ];
}

const columns = computed(() => {
  const pickingColumns = [
    { type: 'seq', title: '序号', width: 65 },
    {
      field: 'picUrl',
      title: '商品图片',
      width: 90,
      slots: { default: 'product' },
    },
    { field: 'productName', title: '商品名称', minWidth: 260 },
    { field: 'properties', title: '销售属性', minWidth: 180 },
    { field: 'barCode', title: '商家编码', minWidth: 140 },
    {
      field: 'orderCount',
      title: '订单数',
      width: 100,
      slots: { default: 'orderCount' },
    },
    {
      field: 'quantity',
      title: '备货数量',
      width: 100,
      slots: { default: 'quantity' },
    },
  ];
  if (type.value === 'picking') return pickingColumns;
  return [
    { type: 'seq', width: 55 },
    {
      field: 'picUrl',
      title: '商品',
      width: 90,
      slots: { default: 'product' },
    },
    { field: 'productName', title: '商品名称', minWidth: 220 },
    { field: 'properties', title: '销售属性', minWidth: 180 },
    { field: 'barCode', title: '商家编码', minWidth: 140 },
    {
      field: 'orderCount',
      title: '订单数',
      width: 90,
      slots: { default: 'orderCount' },
    },
    {
      field: 'quantity',
      title: '商品数量',
      width: 100,
      slots: { default: 'quantity' },
    },
    {
      field: 'amount',
      title: '金额',
      width: 120,
      formatter: ({ cellValue }: { cellValue?: number }) =>
        `￥${fenToYuan(cellValue || 0)}`,
    },
  ];
});

const [Grid, gridApi] = useVbenVxeGrid({
  formOptions: { schema: getFormSchema(type.value), submitOnEnter: true },
  gridOptions: {
    columns: columns.value as VxeTableGridOptions['columns'],
    height: 'auto',
    rowConfig: { keyField: 'rowKey', isHover: true },
    toolbarConfig: { refresh: true, search: true, custom: true },
    proxyConfig: {
      ajax: {
        query: async ({ page }, values) => {
          const query = {
            ...values,
            pageNo: page.currentPage,
            pageSize: page.pageSize,
          };
          const result = await getReportPage(type.value, query);
          const list = result.list.map((row, index) => ({
            ...row,
            rowKey: `${row.spuId ?? ''}-${row.skuId ?? ''}-${index}`,
          }));
          summary.value = { ...result, list };
          return { list, total: result.total };
        },
      },
    },
  } as VxeTableGridOptions<MallTradeReportApi.Row>,
});

watch(type, async (nextType, previousType) => {
  if (nextType === previousType) return;
  gridApi.setState({
    gridOptions: { columns: columns.value as VxeTableGridOptions['columns'] },
  });
  await gridApi.formApi.setState({ schema: getFormSchema(nextType) });
  await gridApi.formApi.setValues({
    statuses: defaultStatuses(nextType),
    dateTime: undefined,
  });
  await gridApi.query();
});

async function currentQuery() {
  return (await gridApi.formApi.getValues()) as MallTradeReportApi.Query;
}
async function handleExport(detail = false) {
  const source = detail
    ? await exportReportDetail(type.value, await currentQuery())
    : await exportReport(type.value, await currentQuery());
  downloadFileFromBlobPart({
    fileName: `${title.value}-${detail ? '明细' : '汇总'}.xls`,
    source,
  });
}
async function handleSave() {
  await saveReportHistory(type.value, await currentQuery());
  message.success('历史快照已保存');
}
async function loadHistory(pageNo = 1, pageSize = historyPageSize.value) {
  historyOpen.value = true;
  historyLoading.value = true;
  historyPageNo.value = pageNo;
  historyPageSize.value = pageSize;
  try {
    const result = await getReportHistoryPage(type.value, { pageNo, pageSize });
    historyRows.value = result.list;
    historyTotal.value = result.total;
  } finally {
    historyLoading.value = false;
  }
}
async function handleHistory() {
  await loadHistory(1, historyPageSize.value);
}
async function handleHistoryPageChange(pageNo: number, pageSize: number) {
  await loadHistory(pageNo, pageSize);
}
async function handleHistoryDetail(row: MallTradeReportApi.History) {
  historyDetailFilters.value = row.filtersJson;
  const result = await getReportHistory(type.value, row.id);
  historyDetail.value = result
    ? {
        ...result,
        list: result.list.map((item, index) => ({
          ...item,
          rowKey: `${item.spuId ?? ''}-${item.skuId ?? ''}-${index}`,
        })),
      }
    : undefined;
  historyDetailOpen.value = true;
}
async function handleHistoryExport(row: MallTradeReportApi.History) {
  const source = await exportReportHistory(type.value, row.id);
  downloadFileFromBlobPart({
    fileName: `${title.value}-历史-${row.id}.xls`,
    source,
  });
}
async function handlePrint(history = false) {
  let query: MallTradeReportApi.Query | undefined;
  if (history) {
    printRows.value = historyDetail.value?.list || [];
    printSummary.value = historyDetail.value;
    if (historyDetailFilters.value) {
      try {
        query = JSON.parse(
          historyDetailFilters.value,
        ) as MallTradeReportApi.Query;
      } catch {
        query = undefined;
      }
    }
  } else {
    query = await currentQuery();
    const result = await getPrintReport(type.value, query);
    printRows.value = result.list;
    printSummary.value = result;
  }
  const dateTime = query?.dateTime || [];
  printTimeRange.value =
    dateTime.length > 0
      ? `${dateTime[0] || '不限'} - ${dateTime[1] || '不限'}`
      : '不限';
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  printGeneratedAt.value = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  printOpen.value = true;
  await nextTick();
  await Promise.all(
    [
      ...document.querySelectorAll<HTMLImageElement>('.report-print-area img'),
    ].map((image) => image.decode().catch(() => undefined)),
  );
  const cleanup = () => {
    printOpen.value = false;
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup, { once: true });
  window.print();
}
</script>

<template>
  <Page :title="title" auto-content-height>
    <div class="report-summary mb-2 grid grid-cols-2 gap-2 xl:grid-cols-4">
      <SummaryCard
        title="订单数量"
        icon="lucide:receipt"
        icon-color="bg-blue-100"
        icon-bg-color="text-blue-500"
        :value="summary?.orderCount || 0"
      />
      <SummaryCard
        title="商品种类"
        icon="lucide:boxes"
        icon-color="bg-green-100"
        icon-bg-color="text-green-500"
        :value="summary?.productTypeCount || 0"
      />
      <SummaryCard
        title="合计商品"
        icon="lucide:shopping-cart"
        icon-color="bg-orange-100"
        icon-bg-color="text-orange-500"
        :value="summary?.productCount || 0"
      />
      <SummaryCard
        title="合计金额"
        icon="lucide:circle-dollar-sign"
        icon-color="bg-purple-100"
        icon-bg-color="text-purple-500"
        prefix="￥"
        :decimals="2"
        :value="Number(fenToYuan(summary?.amount || 0))"
      />
    </div>
    <Grid :table-title="`${title}商品汇总`">
      <template #toolbar-tools>
        <Space wrap>
          <Button
            v-access:code="[`trade:report:${type}:save`]"
            type="primary"
            @click="handleSave"
          >
            保存{{ title }}
          </Button>
          <Button
            v-access:code="[`trade:report:${type}:query`]"
            @click="handleHistory"
          >
            历史记录
          </Button>
          <Button
            v-access:code="[`trade:report:${type}:export`]"
            @click="handleExport()"
          >
            导出汇总
          </Button>
          <Button
            v-if="type === 'reconciliation'"
            v-access:code="[`trade:report:${type}:export`]"
            @click="handleExport(true)"
          >
            导出明细
          </Button>
          <Button @click="handlePrint()">打印</Button>
        </Space>
      </template>
      <template #orderCount="{ row }">
        <Button
          v-if="row.orders?.length"
          type="link"
          @click="relatedOrders = row"
          >
{{ row.orderCount }}
</Button>
        <span v-else>{{ row.orderCount }}</span>
      </template>
      <template #quantity="{ row }">
        <Button
          v-if="row.orders?.length"
          type="link"
          @click="relatedOrders = row"
          >
{{ row.quantity }}
</Button>
        <span v-else>{{ row.quantity }}</span>
      </template>
      <template #product="{ row }">
        <Image v-if="row.picUrl" :src="row.picUrl" :width="48" :height="48" />
        <span v-else class="text-gray-400">无图片</span>
      </template>
    </Grid>
    <Modal
      :open="!!relatedOrders"
      title="关联订单"
      :footer="null"
      @cancel="relatedOrders = undefined"
    >
      <div v-for="order in relatedOrders?.orders" :key="order.id">
        <RouterLink
          :to="{ name: 'TradeOrderDetail', params: { id: order.id } }"
          @click="relatedOrders = undefined"
        >
          {{ order.no || order.id }}
        </RouterLink>
        <RouterLink
          v-if="order.userId"
          class="ml-3"
          :to="{ name: 'MemberUserDetail', query: { id: order.userId } }"
          @click="relatedOrders = undefined"
        >
          购买人 UID {{ order.userId }}
        </RouterLink>
      </div>
    </Modal>
    <Teleport to="body">
      <section v-if="printOpen" class="report-print-area" :class="type">
        <h1>{{ title }}</h1>
        <div class="print-meta">
          <p>
            {{ type === 'picking' ? '付款起止时间' : '发货起止时间' }}：{{
              printTimeRange
            }}
          </p>
          <p>统计时间：{{ printGeneratedAt }}</p>
          <p class="print-summary">
            订单数量：{{ printSummary?.orderCount || 0 }} 笔，商品种类：{{
              printSummary?.productTypeCount || 0
            }}
            种， 合计商品：{{
              printSummary?.productCount || 0
            }}
            件，合计金额：{{ fenToYuan(printSummary?.amount || 0) }}
            元
          </p>
        </div>
        <table>
          <thead>
            <tr>
              <th>序号</th>
              <th>商品图片</th>
              <th>名称</th>
              <th>销售属性</th>
              <th>商家编码</th>
              <th>{{ type === 'picking' ? '单品数量' : '商品数量' }}</th>
              <th v-if="type === 'reconciliation'">金额</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(row, index) in printRows"
              :key="`${row.spuId}-${row.skuId}-${index}`"
            >
              <td>{{ index + 1 }}</td>
              <td><img v-if="row.picUrl" :src="row.picUrl" alt="" /></td>
              <td>{{ row.productName }}</td>
              <td>{{ row.properties }}</td>
              <td>{{ row.barCode }}</td>
              <td>{{ row.quantity }}</td>
              <td v-if="type === 'reconciliation'">
                {{ fenToYuan(row.amount || 0) }}
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </Teleport>
    <Modal
      v-model:open="historyOpen"
      :title="`${title}历史记录`"
      :footer="null"
      width="760px"
    >
      <a-table
        :loading="historyLoading"
        :data-source="historyRows"
        :pagination="{
          current: historyPageNo,
          pageSize: historyPageSize,
          total: historyTotal,
          showSizeChanger: true,
          onChange: handleHistoryPageChange,
        }"
        row-key="id"
        size="small"
      >
        <a-table-column
          key="createTime"
          title="生成时间"
          data-index="createTime"
        />
        <a-table-column
          key="orderCount"
          title="订单数"
          data-index="orderCount"
        />
        <a-table-column
          key="productCount"
          title="商品数量"
          data-index="productCount"
        />
        <a-table-column key="amount" title="金额">
          <template #default="{ record }">
            ￥{{ fenToYuan(record.amount || 0) }}
          </template>
        </a-table-column>
        <a-table-column key="action" title="操作">
          <template #default="{ record }">
            <Space>
              <Button
                v-access:code="[`trade:report:${type}:query`]"
                type="link"
                @click="handleHistoryDetail(record)"
              >
                查看快照
</Button><Button
                v-access:code="[`trade:report:${type}:export`]"
                type="link"
                @click="handleHistoryExport(record)"
              >
                导出
              </Button>
            </Space>
          </template>
        </a-table-column>
      </a-table>
    </Modal>
    <Modal
      v-model:open="historyDetailOpen"
      :title="`${title}历史快照`"
      :footer="null"
      width="1100px"
    >
      <div>
        <div class="mb-3 flex items-center justify-between">
          <div class="grid grid-cols-4 gap-2 text-sm">
            <span>订单：{{ historyDetail?.orderCount || 0 }}</span><span>种类：{{ historyDetail?.productTypeCount || 0 }}</span><span>数量：{{ historyDetail?.productCount || 0 }}</span><span>金额：￥{{ fenToYuan(historyDetail?.amount || 0) }}</span>
          </div>
          <Button @click="handlePrint(true)">打印</Button>
        </div>
        <a-table
          :data-source="historyDetail?.list || []"
          :pagination="false"
          row-key="rowKey"
          size="small"
        >
          <a-table-column
            key="productName"
            title="商品名称"
            data-index="productName"
          />
          <a-table-column
            key="properties"
            title="销售属性"
            data-index="properties"
          />
          <a-table-column key="barCode" title="商家编码" data-index="barCode" />
          <a-table-column key="quantity" title="数量" data-index="quantity" />
          <a-table-column key="amount" title="金额">
            <template #default="{ record }">
              ￥{{ fenToYuan(record.amount || 0) }}
            </template>
          </a-table-column>
        </a-table>
      </div>
    </Modal>
  </Page>
</template>

<style scoped>
.report-print-area {
  display: none;
}

@media print {
  @page {
    size: a4 portrait;
    margin: 12mm 10mm;
  }

  :global(body > *:not(.report-print-area)) {
    display: none !important;
  }

  :global(body > .report-print-area) {
    display: block !important;
  }

  .report-print-area {
    position: static;
    width: 100%;
    padding: 0;
    font-family: 'Times New Roman', SimSun, serif;
    font-size: 8pt;
    line-height: 1.35;
    color: #000;
    background: #fff;
  }

  .report-print-area h1 {
    margin: 0 0 4mm;
    font-size: 11pt;
    font-weight: 700;
    text-align: center;
  }

  .print-meta p {
    margin: 0;
  }

  .print-summary {
    margin: 0 0 1.5mm !important;
  }

  .report-print-area table {
    width: 100%;
    font-size: 7.5pt;
    table-layout: fixed;
    border-collapse: collapse;
    break-inside: auto;
  }

  .report-print-area thead {
    display: table-header-group;
  }

  .report-print-area tr {
    break-inside: avoid;
  }

  .report-print-area th,
  .report-print-area td {
    padding: 1.1mm 0.7mm;
    text-align: center;
    overflow-wrap: anywhere;
    border: 0.7px solid #222;
  }

  .report-print-area.picking th:nth-child(1),
  .report-print-area.picking td:nth-child(1) {
    width: 6%;
  }

  .report-print-area.picking th:nth-child(2),
  .report-print-area.picking td:nth-child(2) {
    width: 7%;
  }

  .report-print-area.picking th:nth-child(3),
  .report-print-area.picking td:nth-child(3) {
    width: 25%;
  }

  .report-print-area.picking th:nth-child(4),
  .report-print-area.picking td:nth-child(4) {
    width: 34%;
  }

  .report-print-area.picking th:nth-child(5),
  .report-print-area.picking td:nth-child(5) {
    width: 17%;
  }

  .report-print-area.picking th:nth-child(6),
  .report-print-area.picking td:nth-child(6) {
    width: 11%;
  }

  .report-print-area.reconciliation th:nth-child(1),
  .report-print-area.reconciliation td:nth-child(1) {
    width: 5%;
  }

  .report-print-area.reconciliation th:nth-child(2),
  .report-print-area.reconciliation td:nth-child(2) {
    width: 8%;
  }

  .report-print-area.reconciliation th:nth-child(3),
  .report-print-area.reconciliation td:nth-child(3) {
    width: 17%;
  }

  .report-print-area.reconciliation th:nth-child(4),
  .report-print-area.reconciliation td:nth-child(4) {
    width: 26%;
  }

  .report-print-area.reconciliation th:nth-child(5),
  .report-print-area.reconciliation td:nth-child(5) {
    width: 14%;
  }

  .report-print-area.reconciliation th:nth-child(6),
  .report-print-area.reconciliation td:nth-child(6) {
    width: 10%;
  }

  .report-print-area.reconciliation th:nth-child(7),
  .report-print-area.reconciliation td:nth-child(7) {
    width: 10%;
  }

  .report-print-area.reconciliation th:nth-child(8),
  .report-print-area.reconciliation td:nth-child(8) {
    width: 10%;
  }

  .report-print-area td:nth-child(3),
  .report-print-area td:nth-child(4) {
    text-align: left;
  }

  .report-print-area img {
    display: block;
    width: 8mm;
    height: 8mm;
    margin: auto;
    object-fit: contain;
  }
}
</style>
