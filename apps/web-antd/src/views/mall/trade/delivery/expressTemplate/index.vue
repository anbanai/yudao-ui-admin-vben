<script lang="ts" setup>
import type { VxeTableGridOptions } from '#/adapter/vxe-table';
import type { MallDeliveryExpressTemplateApi } from '#/api/mall/trade/delivery/expressTemplate';

import { Page, useVbenModal } from '@vben/common-ui';

import { message } from 'ant-design-vue';

import { ACTION_ICON, TableAction, useVbenVxeGrid } from '#/adapter/vxe-table';
import {
  deleteDeliveryExpressTemplate,
  getDeliveryExpressTemplatePage,
} from '#/api/mall/trade/delivery/expressTemplate';
import {
  deleteMerchantTemplate,
  getMerchantTemplatePage,
} from '#/api/merchant/express-template';
import { $t } from '#/locales';

import { useGridColumns, useGridFormSchema } from './data';
import Form from './modules/form.vue';

const props = defineProps<{ merchantConsole?: boolean }>();
const [FormModal, formModalApi] = useVbenModal({
  connectedComponent: Form,
  destroyOnClose: true,
});

/** 刷新表格 */
function handleRefresh() {
  gridApi.query();
}

/** 创建快递模板 */
function handleCreate() {
  formModalApi.setData(null).open();
}

/** 编辑快递模板 */
function handleEdit(
  row: MallDeliveryExpressTemplateApi.DeliveryExpressTemplate,
) {
  formModalApi.setData(row).open();
}

function handleCopy(
  row: MallDeliveryExpressTemplateApi.DeliveryExpressTemplate,
) {
  formModalApi.setData({ id: row.id, copy: true }).open();
}

/** 删除快递模板 */
async function handleDelete(
  row: MallDeliveryExpressTemplateApi.DeliveryExpressTemplate,
) {
  const hideLoading = message.loading({
    content: $t('ui.actionMessage.deleting', [row.name]),
    duration: 0,
  });
  try {
    await (
      props.merchantConsole
        ? deleteMerchantTemplate
        : deleteDeliveryExpressTemplate
    )(row.id);
    message.success($t('ui.actionMessage.deleteSuccess', [row.name]));
    handleRefresh();
  } finally {
    hideLoading();
  }
}

const [Grid, gridApi] = useVbenVxeGrid({
  formOptions: {
    schema: useGridFormSchema(props.merchantConsole).filter(
      (field) => !props.merchantConsole || field.fieldName !== 'merchantId',
    ),
  },
  gridOptions: {
    columns: useGridColumns(props.merchantConsole),
    height: 'auto',
    keepSource: true,
    proxyConfig: {
      ajax: {
        query: async ({ page }, formValues) => {
          return await (
            props.merchantConsole
              ? getMerchantTemplatePage
              : getDeliveryExpressTemplatePage
          )({
            pageNo: page.currentPage,
            pageSize: page.pageSize,
            ...formValues,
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
  } as VxeTableGridOptions<MallDeliveryExpressTemplateApi.DeliveryExpressTemplate>,
});
</script>

<template>
  <Page auto-content-height>
    <FormModal :merchant-console="merchantConsole" @success="handleRefresh" />
    <Grid table-title="快递模板列表">
      <template #toolbar-tools>
        <TableAction
          :actions="[
            {
              label: $t('ui.actionTitle.create', ['快递模板']),
              type: 'primary',
              icon: ACTION_ICON.ADD,
              auth: merchantConsole
                ? undefined
                : ['trade:delivery:express-template:create'],
              onClick: handleCreate,
            },
          ]"
        />
      </template>
      <template #actions="{ row }">
        <TableAction
          :actions="[
            {
              label: $t('common.edit'),
              type: 'link',
              icon: ACTION_ICON.EDIT,
              ifShow: row.merchantId != null || !row.productCount,
              auth: merchantConsole
                ? undefined
                : ['trade:delivery:express-template:update'],
              onClick: handleEdit.bind(null, row),
            },
            {
              label: '复制',
              type: 'link',
              auth: merchantConsole
                ? undefined
                : ['trade:delivery:express-template:create'],
              onClick: handleCopy.bind(null, row),
            },
            {
              label: $t('common.delete'),
              type: 'link',
              danger: true,
              icon: ACTION_ICON.DELETE,
              auth: merchantConsole
                ? undefined
                : ['trade:delivery:express-template:delete'],
              popConfirm: {
                title: $t('ui.actionMessage.deleteConfirm', [row.name]),
                confirm: handleDelete.bind(null, row),
              },
            },
          ]"
        />
      </template>
    </Grid>
  </Page>
</template>
