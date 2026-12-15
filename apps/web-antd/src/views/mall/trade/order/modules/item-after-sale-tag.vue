<script lang="ts" setup>
import type { MallOrderApi } from '#/api/mall/trade/order';

import { RouterLink } from 'vue-router';

import { useAccess } from '@vben/access';
import { DICT_TYPE } from '@vben/constants';

import { DictTag } from '#/components/dict-tag';

defineProps<{ item: MallOrderApi.OrderItem }>();

const { hasAccessByCodes } = useAccess();
</script>

<template>
  <RouterLink
    v-if="
      item.afterSaleStatus === 10 &&
      item.afterSaleId &&
      item.afterSaleId > 0 &&
      hasAccessByCodes(['trade:after-sale:query'])
    "
    :to="{ name: 'TradeAfterSaleDetail', params: { id: item.afterSaleId } }"
    class="inline-block cursor-pointer hover:underline"
    title="查看售后单"
    @click.stop
  >
    <DictTag
      :type="DICT_TYPE.TRADE_ORDER_ITEM_AFTER_SALE_STATUS"
      :value="item.afterSaleStatus"
    />
  </RouterLink>
  <DictTag
    v-else
    :type="DICT_TYPE.TRADE_ORDER_ITEM_AFTER_SALE_STATUS"
    :value="item.afterSaleStatus"
  />
</template>
