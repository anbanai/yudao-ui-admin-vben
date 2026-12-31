<script setup lang="ts">
import type { VxeTableGridOptions } from '#/adapter/vxe-table';
import type { MallAfterSaleApi } from '#/api/mall/trade/afterSale';
import type { MallOrderApi } from '#/api/mall/trade/order';

import {
  computed,
  onActivated,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  ref,
} from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { useAccess } from '@vben/access';
import { confirm, Page, useVbenModal } from '@vben/common-ui';
import { DICT_TYPE } from '@vben/constants';
import { useTabs } from '@vben/hooks';
import { $t } from '@vben/locales';

import {
  Button,
  Descriptions,
  Input,
  message,
  Modal,
  Tag,
} from 'ant-design-vue';

import { useVbenVxeGrid } from '#/adapter/vxe-table';
import {
  agreeAfterSale,
  cancelReturnShipment,
  getAfterSale,
  getReturnShipment,
  getReturnShipmentTraces,
  manualReturnShipment,
  receiveAfterSale,
  refundAfterSale,
  registerExchangeShipment,
  retryReturnShipment,
} from '#/api/mall/trade/afterSale';
import { useDescription } from '#/components/description';
import { DictTag } from '#/components/dict-tag';
import { TableAction } from '#/components/table-action';

import DisagreeForm from '../modules/disagree-form.vue';
import RefuseForm from '../modules/refuse-form.vue';
import {
  AFTER_SALE_REFUND_WAY,
  agreeAndRefundAfterSale,
  refundAction,
} from '../refund-flow';
import {
  useAfterSaleInfoSchema,
  useOperateLogSchema,
  useProductColumns,
  useRefundStatusSchema,
} from './data';
import OriginalOrder from './original-order.vue';
import ReturnLogistics from './return-logistics.vue';
import { formatShipmentTime } from './shipment-time';

defineOptions({ name: 'TradeAfterSaleDetail' });

const route = useRoute();
const router = useRouter();
const tabs = useTabs();
const { hasAccessByCodes } = useAccess();

const loading = ref(false);
const afterSaleId = ref(0);
const afterSale = ref<MallAfterSaleApi.AfterSale>({
  order: {},
  orderItem: {},
  logs: [],
});
const returnShipment = ref<MallAfterSaleApi.ReturnShipment>();
const traces = ref<MallAfterSaleApi.ReturnShipment['traces']>([]);
const manualModalOpen = ref(false);
const exchangeModalOpen = ref(false);
const exchangeLogisticsId = ref('');
const exchangeLogisticsNo = ref('');
const manualLogisticsId = ref('');
const manualLogisticsNo = ref('');
const correctionReason = ref('');
const originalWaybill = ref<{ logisticsId: number; logisticsNo: string }>();
const refreshingTraces = ref(false);
const canUseManualWaybill = computed(
  () =>
    !returnShipment.value ||
    ['CANCELLED', 'CREATE_FAILED'].includes(returnShipment.value.status || ''),
);
const canCorrectWaybill = computed(
  () =>
    afterSale.value.status === 30 &&
    Boolean(afterSale.value.logisticsId && afterSale.value.logisticsNo) &&
    canUseManualWaybill.value,
);

function maskMobile(mobile?: string) {
  if (!mobile) return '';
  return mobile.length >= 7
    ? `${mobile.slice(0, 3)}****${mobile.slice(-4)}`
    : '****';
}

const [AfterSaleDescriptions] = useDescription({
  title: '售后信息',
  bordered: false,
  column: 3,
  class: 'mx-4',
  schema: useAfterSaleInfoSchema(),
});

const [RefundStatusDescriptions] = useDescription({
  title: '退款状态',
  bordered: false,
  column: 1,
  class: 'mx-4',
  schema: useRefundStatusSchema(),
});

const [ProductGrid, productGridApi] = useVbenVxeGrid({
  gridOptions: {
    cellConfig: {
      height: 60,
    },
    columns: useProductColumns(),
    data: [],
    height: 'auto',
    border: true,
    pagerConfig: {
      enabled: false,
    },
    toolbarConfig: {
      refresh: true,
      search: true,
    },
  } as VxeTableGridOptions<MallOrderApi.OrderItem>,
});

const [OperateLogGrid, operateLogGridApi] = useVbenVxeGrid({
  gridOptions: {
    columns: useOperateLogSchema(),
    data: [],
    border: true,
    pagerConfig: {
      enabled: false,
    },
    toolbarConfig: {
      refresh: true,
      search: true,
    },
  } as VxeTableGridOptions,
});

const [DisagreeModal, disagreeModalApi] = useVbenModal({
  connectedComponent: DisagreeForm,
  destroyOnClose: true,
});

const [RefuseModal, refuseModalApi] = useVbenModal({
  connectedComponent: RefuseForm,
  destroyOnClose: true,
});

const currentRefundAction = computed(() => refundAction(afterSale.value));
let visible = true;
let refreshTimer: ReturnType<typeof setTimeout> | undefined;

function pauseRefundRefresh() {
  visible = false;
  clearTimeout(refreshTimer);
}

function scheduleRefundRefresh() {
  clearTimeout(refreshTimer);
  if (visible && currentRefundAction.value === 'refresh') {
    refreshTimer = setTimeout(() => {
      void getDetail(true);
    }, 5000);
  }
}

onBeforeUnmount(pauseRefundRefresh);
onDeactivated(pauseRefundRefresh);
onActivated(() => {
  if (!visible) {
    visible = true;
    void getDetail();
  }
});

/** 获得详情 */
async function getDetail(quiet = false) {
  clearTimeout(refreshTimer);
  if (!quiet) loading.value = true;
  try {
    const res = await getAfterSale(afterSaleId.value);
    if (res === null) {
      message.error('售后订单不存在');
      handleBack();
      return;
    }
    if (quiet && refundAction(res) === 'refresh') return;
    afterSale.value = res;
    returnShipment.value = undefined;
    traces.value = [];
    if (
      [20, 30].includes(res.way ?? 0) &&
      hasAccessByCodes(['trade:after-sale:return-shipment:query'])
    ) {
      try {
        returnShipment.value = await getReturnShipment(afterSaleId.value);
        traces.value = returnShipment.value?.traces || [];
      } catch {
        message.warning('退货取件信息加载失败，请刷新后重试');
      }
    }
    productGridApi.setGridOptions({
      data: res.orderItem ? [res.orderItem] : [],
    });
    operateLogGridApi.setGridOptions({
      data: afterSale.value.logs || [],
    });
  } finally {
    loading.value = false;
    scheduleRefundRefresh();
  }
}

async function handleRetryReturnShipment() {
  await confirm('确认重试创建顺丰退货取件单？');
  await retryReturnShipment(afterSaleId.value);
  message.success('已提交重试');
  await getDetail();
}

async function handleCancelReturnShipment() {
  await confirm('确认取消尚未揽收的取件单？');
  await cancelReturnShipment(afterSaleId.value);
  message.success('已取消取件');
  await getDetail();
}

async function refreshTraces() {
  if (refreshingTraces.value) return;
  const id = afterSaleId.value;
  refreshingTraces.value = true;
  try {
    const result = await getReturnShipmentTraces(id);
    if (id !== afterSaleId.value) return;
    traces.value = result.traces;
    if (result.traces.length === 0) {
      message.info(
        result.emptyReason || '暂未同步到退货轨迹，请核对承运商记录',
        6,
      );
    } else if (returnShipment.value?.waybillNo && !canUseManualWaybill.value) {
      try {
        const [detail, shipment] = await Promise.all([
          getAfterSale(id),
          getReturnShipment(id),
        ]);
        if (id !== afterSaleId.value) return;
        if (detail) afterSale.value = detail;
        if (shipment) returnShipment.value = shipment;
      } catch {
        if (id === afterSaleId.value) {
          message.warning('轨迹已更新，售后状态刷新失败，请刷新页面');
        }
      }
    }
  } catch {
    if (id === afterSaleId.value) message.error('查询退货轨迹失败，请稍后重试');
  } finally {
    refreshingTraces.value = false;
  }
}

async function handleManualReturnShipment() {
  if (!manualLogisticsId.value || !manualLogisticsNo.value) {
    message.warning('请填写物流公司编号和物流单号');
    return;
  }
  const original = originalWaybill.value;
  if (original && !correctionReason.value.trim()) {
    message.warning('请填写更正原因');
    return;
  }
  await manualReturnShipment(afterSaleId.value, {
    previousLogisticsId: original?.logisticsId,
    previousLogisticsNo: original?.logisticsNo,
    correctionReason: original ? correctionReason.value.trim() : undefined,
    logisticsId: Number(manualLogisticsId.value),
    logisticsNo: manualLogisticsNo.value,
  });
  manualModalOpen.value = false;
  message.success(original ? '已更正退货物流' : '已补录退货物流');
  await getDetail();
}

function openManualReturnShipment() {
  const { logisticsId, logisticsNo } = afterSale.value;
  originalWaybill.value =
    canCorrectWaybill.value && logisticsId && logisticsNo
      ? { logisticsId, logisticsNo }
      : undefined;
  manualLogisticsId.value = originalWaybill.value ? String(logisticsId) : '';
  manualLogisticsNo.value = originalWaybill.value?.logisticsNo || '';
  correctionReason.value = '';
  manualModalOpen.value = true;
}

/** 同意售后 */
async function handleAgree() {
  await confirm(
    afterSale.value.way === AFTER_SALE_REFUND_WAY
      ? '是否同意售后并立即退款？'
      : '是否同意售后？',
  );
  const hideLoading = message.loading({
    content: '正在处理中...',
    duration: 0,
  });
  try {
    await agreeAndRefundAfterSale(afterSale.value.id!, afterSale.value.way, {
      agreeAfterSale,
      refundAfterSale,
    });
    message.success(
      afterSale.value.way === AFTER_SALE_REFUND_WAY
        ? '退款操作已提交，请以退款状态为准'
        : $t('ui.actionMessage.operationSuccess'),
    );
  } finally {
    await getDetail();
    hideLoading();
  }
}

/** 拒绝售后 */
function handleDisagree() {
  disagreeModalApi.setData({ afterSale: afterSale.value }).open();
}

/** 确认收货 */
async function handleReceive() {
  await confirm('是否确认收货？');
  const hideLoading = message.loading({
    content: '正在处理中...',
    duration: 0,
  });
  try {
    await receiveAfterSale(afterSale.value.id!);
    message.success($t('ui.actionMessage.operationSuccess'));
  } finally {
    await getDetail();
    hideLoading();
  }
}

function openExchangeShipment() {
  exchangeLogisticsId.value = '';
  exchangeLogisticsNo.value = '';
  exchangeModalOpen.value = true;
}

async function handleExchangeShipment() {
  if (!exchangeLogisticsId.value || !exchangeLogisticsNo.value.trim()) {
    message.warning('请填写物流公司编号和物流单号');
    return;
  }
  await registerExchangeShipment({
    id: afterSale.value.id!,
    logisticsId: Number(exchangeLogisticsId.value),
    logisticsNo: exchangeLogisticsNo.value.trim(),
  });
  exchangeModalOpen.value = false;
  message.success('换货运单已登记');
  await getDetail();
}

/** 拒绝收货 */
function handleRefuse() {
  refuseModalApi.setData({ afterSale: afterSale.value }).open();
}

/** 确认退款 */
async function handleRefund() {
  await confirm('是否确认退款？');
  const hideLoading = message.loading({
    content: '正在处理中...',
    duration: 0,
  });
  try {
    await refundAfterSale(afterSale.value.id!);
    message.success($t('ui.actionMessage.operationSuccess'));
  } finally {
    await getDetail();
    hideLoading();
  }
}

/** 返回列表页 */
function handleBack() {
  tabs.closeCurrentTab();
  router.push({ name: 'TradeAfterSale' });
}

/** Only refund-capable operators can approve refund-only requests in one step. */
function canAgreeAfterSale() {
  if (!hasAccessByCodes(['trade:after-sale:agree'])) {
    return false;
  }
  return (
    afterSale.value.way !== AFTER_SALE_REFUND_WAY ||
    hasAccessByCodes(['trade:after-sale:refund'])
  );
}

/** 初始化 */
onMounted(() => {
  afterSaleId.value = Number(route.params.id);
  getDetail();
});
</script>

<template>
  <Page auto-content-height :title="afterSale.no" :loading="loading">
    <template #extra>
      <TableAction
        :actions="[
          {
            label: '返回',
            type: 'default',
            icon: 'lucide:arrow-left',
            onClick: handleBack,
          },
          {
            label:
              afterSale.way === AFTER_SALE_REFUND_WAY
                ? '同意并退款'
                : '同意售后',
            type: 'primary',
            onClick: handleAgree,
            ifShow: afterSale.status === 10 && canAgreeAfterSale(),
          },
          {
            label: '拒绝售后',
            type: 'primary',
            danger: true,
            onClick: handleDisagree,
            ifShow:
              afterSale.status === 10 &&
              hasAccessByCodes(['trade:after-sale:disagree']),
          },
          {
            label: '确认收货',
            type: 'primary',
            onClick: handleReceive,
            ifShow:
              afterSale.status === 30 &&
              hasAccessByCodes(['trade:after-sale:receive']),
          },
          {
            label: '登记换货运单',
            type: 'primary',
            onClick: openExchangeShipment,
            ifShow:
              afterSale.way === 30 &&
              afterSale.status === 41 &&
              hasAccessByCodes(['trade:after-sale:receive']),
          },
          {
            label: '重试创建取件单',
            type: 'primary',
            onClick: handleRetryReturnShipment,
            ifShow:
              returnShipment?.status === 'CREATE_FAILED' &&
              hasAccessByCodes(['trade:after-sale:return-shipment:retry']),
          },
          {
            label: '取消取件单',
            type: 'default',
            danger: true,
            onClick: handleCancelReturnShipment,
            ifShow:
              ['CREATING', 'PICKUP_PENDING'].includes(
                returnShipment?.status || '',
              ) &&
              hasAccessByCodes(['trade:after-sale:return-shipment:cancel']),
          },
          {
            label: canCorrectWaybill ? '更正退货运单' : '人工补录物流',
            type: 'default',
            onClick: openManualReturnShipment,
            ifShow:
              afterSale.way === 20 &&
              canUseManualWaybill &&
              (afterSale.status === 20 || canCorrectWaybill) &&
              hasAccessByCodes(['trade:after-sale:return-shipment:manual']),
          },
          {
            label: '拒绝收货',
            type: 'primary',
            danger: true,
            onClick: handleRefuse,
            ifShow:
              afterSale.status === 30 &&
              hasAccessByCodes(['trade:after-sale:receive']),
          },
          {
            label:
              currentRefundAction === 'refresh'
                ? '刷新退款状态'
                : currentRefundAction === 'retry'
                  ? '重试退款'
                  : '确认退款',
            type: 'primary',
            onClick:
              currentRefundAction === 'refresh'
                ? () => getDetail()
                : handleRefund,
            ifShow:
              afterSale.status === 40 &&
              hasAccessByCodes(['trade:after-sale:refund']),
          },
        ]"
      />
    </template>

    <!-- 拒绝售后弹窗 -->
    <DisagreeModal @success="getDetail" />

    <!-- 拒绝收货弹窗 -->
    <RefuseModal @success="getDetail" />

    <Modal
      v-model:open="manualModalOpen"
      :title="originalWaybill ? '更正退货运单' : '人工补录退货物流'"
      @ok="handleManualReturnShipment"
    >
      <div v-if="originalWaybill" class="mb-3">
        原运单号 {{ originalWaybill.logisticsNo }}
      </div>
      <div class="mb-3">物流公司编号</div>
      <Input
        v-model:value="manualLogisticsId"
        class="mb-4"
        placeholder="请输入物流公司编号"
      />
      <div class="mb-3">物流单号</div>
      <Input
        v-model:value="manualLogisticsNo"
        :maxlength="64"
        placeholder="请输入物流单号"
      />
      <template v-if="originalWaybill">
        <div class="my-3">更正原因</div>
        <Input
          v-model:value="correctionReason"
          :maxlength="80"
          placeholder="请输入更正原因"
        />
      </template>
    </Modal>

    <Modal
      v-model:open="exchangeModalOpen"
      title="登记换货运单"
      @ok="handleExchangeShipment"
    >
      <div class="mb-3">物流公司编号</div>
      <Input
        v-model:value="exchangeLogisticsId"
        class="mb-4"
        placeholder="请输入物流公司编号"
      />
      <div class="mb-3">物流单号</div>
      <Input
        v-model:value="exchangeLogisticsNo"
        :maxlength="64"
        placeholder="请输入换货商品运单号"
      />
    </Modal>

    <!-- 订单信息 -->
    <div class="mb-4">
      <OriginalOrder :after-sale="afterSale" />
    </div>
    <!-- 售后信息 -->
    <div class="mb-4">
      <AfterSaleDescriptions :data="afterSale" />
      <Descriptions class="mx-4" :column="3" :colon="false">
        <Descriptions.Item
          :label="
            afterSale.way === 30
              ? '换货原因'
              : afterSale.way === 20
                ? '退货原因'
                : '退款原因'
          "
        >
          {{ afterSale.applyReason || '-' }}
        </Descriptions.Item>
      </Descriptions>
    </div>
    <!-- 退款状态 -->
    <div v-if="afterSale.way !== 30" class="mb-4">
      <RefundStatusDescriptions :data="afterSale" />
    </div>
    <div v-if="afterSale.way === 30" class="mb-4">
      <Descriptions title="换货信息" bordered size="small" :column="2">
        <Descriptions.Item label="原订单 SKU 与数量">
          按原订单商品办理
        </Descriptions.Item>
        <Descriptions.Item label="退款/补款">不涉及</Descriptions.Item>
        <Descriptions.Item
          v-if="afterSale.exchangeLogisticsName"
          label="承运商"
        >
          {{ afterSale.exchangeLogisticsName }}
        </Descriptions.Item>
        <Descriptions.Item label="替换品运单号">
          {{ afterSale.exchangeLogisticsNo || '商家确认收到旧件后登记' }}
        </Descriptions.Item>
        <Descriptions.Item label="登记发货时间">
          {{ formatShipmentTime(afterSale.exchangeDeliveryTime) }}
        </Descriptions.Item>
        <Descriptions.Item label="买家收货时间">
          {{ formatShipmentTime(afterSale.exchangeReceiveTime) }}
        </Descriptions.Item>
      </Descriptions>
    </div>
    <div v-if="returnShipment" class="mb-4">
      <Descriptions title="退货取件物流" bordered size="small" :column="2">
        <Descriptions.Item label="服务商">
          {{ returnShipment.provider || '-' }}
        </Descriptions.Item>
        <Descriptions.Item label="状态">
          {{ returnShipment.statusName || returnShipment.status || '-' }}
        </Descriptions.Item>
        <Descriptions.Item label="运单号">
          {{ returnShipment.waybillNo || '-' }}
        </Descriptions.Item>
        <Descriptions.Item label="预约时间">
          {{ formatShipmentTime(returnShipment.appointmentTime) }}
        </Descriptions.Item>
        <Descriptions.Item label="费用承担">
          {{ returnShipment.feePayerName || returnShipment.feePayer || '-' }}
        </Descriptions.Item>
        <Descriptions.Item label="预计/实际费用">
          {{ returnShipment.estimatedFee ?? '-' }} /
          {{ returnShipment.actualFee ?? '-' }} 分
        </Descriptions.Item>
        <Descriptions.Item label="已扣退款运费">
          {{ returnShipment.refundDeductedFee ?? '-' }} 分
        </Descriptions.Item>
        <Descriptions.Item label="取件联系人">
          {{ returnShipment.pickupContactName || '-' }}
          {{ maskMobile(returnShipment.pickupContactMobile) }}
        </Descriptions.Item>
        <Descriptions.Item label="取件地址">
          {{ returnShipment.pickupAddress || '-' }}
        </Descriptions.Item>
        <Descriptions.Item label="退货地址">
          {{ returnShipment.returnAddress || '-' }}
        </Descriptions.Item>
        <Descriptions.Item
          v-if="returnShipment.errorMessage"
          label="异常原因"
          :span="2"
        >
          <span class="text-red-500">{{ returnShipment.errorMessage }}</span>
        </Descriptions.Item>
      </Descriptions>
    </div>
    <ReturnLogistics
      :carrier="afterSale.logisticsName"
      :logistics-no="afterSale.logisticsNo"
      :traces="traces"
    >
      <template
        v-if="
          [20, 30].includes(afterSale.way ?? 0) &&
          (afterSale.logisticsNo || returnShipment?.waybillNo) &&
          hasAccessByCodes(['trade:after-sale:return-shipment:query'])
        "
        #extra
      >
        <Button :loading="refreshingTraces" @click="refreshTraces">
          <template #icon>
            <span class="icon-[lucide--refresh-cw] mr-1.5 align-middle"></span>
          </template>
          查询退货轨迹
        </Button>
      </template>
    </ReturnLogistics>
    <!-- 商品信息 -->
    <div class="mb-4">
      <ProductGrid table-title="商品信息">
        <template #spuName="{ row }">
          <div class="flex flex-1 flex-col items-start gap-1 text-left">
            <span class="text-sm">{{ row.spuName }}</span>
            <div class="flex flex-wrap gap-1">
              <Tag
                v-for="property in row.properties"
                :key="property.propertyId!"
                size="small"
              >
                {{ property.propertyName }}: {{ property.valueName }}
              </Tag>
            </div>
          </div>
        </template>
      </ProductGrid>
    </div>
    <!-- 操作日志 -->
    <div>
      <OperateLogGrid table-title="售后日志">
        <template #userType="{ row }">
          <Tag v-if="row.userId === 0" color="default">系统</Tag>
          <DictTag v-else :type="DICT_TYPE.USER_TYPE" :value="row.userType" />
        </template>
      </OperateLogGrid>
    </div>
  </Page>
</template>
