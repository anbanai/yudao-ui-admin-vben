<script setup lang="ts">
import type { MemberShopProperty } from './config';

import type { MallSpuApi } from '#/api/mall/product/spu';

import { computed, ref, watch } from 'vue';

import { fenToYuan } from '@vben/utils';

import { Button, Image } from 'ant-design-vue';

import { getSpuPage } from '#/api/mall/product/spu';

defineOptions({ name: 'MemberShop' });

const props = defineProps<{ property: MemberShopProperty }>();
const products = ref<MallSpuApi.Spu[]>([]);
const loading = ref(false);
const failed = ref(false);
let requestId = 0;
const columns = computed(() =>
  props.property.layoutType === 'threeCol' ? 3 : 2,
);
const sortQuery = computed(() => {
  switch (props.property.sortType) {
    case 'latest': {
      return { sortField: 'createTime', sortAsc: false };
    }
    case 'priceAsc': {
      return { sortField: 'price', sortAsc: true };
    }
    case 'priceDesc': {
      return { sortField: 'price', sortAsc: false };
    }
    case 'sales': {
      return { sortField: 'salesCount', sortAsc: false };
    }
    default: {
      return {};
    }
  }
});

async function refreshProducts() {
  const currentRequestId = ++requestId;
  products.value = [];
  loading.value = true;
  failed.value = false;
  try {
    const result = await getSpuPage({
      pageNo: 1,
      pageSize: 50,
      memberShopEnabled: true,
      tabType: 0,
      ...sortQuery.value,
    });
    const availableProducts = (result.list || [])
      .filter((product) => product.memberShopEnabled)
      .slice(0, props.property.pageSize || 12);
    if (currentRequestId === requestId) products.value = availableProducts;
  } catch {
    if (currentRequestId === requestId) failed.value = true;
  } finally {
    if (currentRequestId === requestId) loading.value = false;
  }
}

watch(
  () => [props.property.pageSize, props.property.sortType],
  refreshProducts,
  { immediate: true },
);
</script>

<template>
  <section class="member-shop-preview">
    <header class="member-shop-preview__header">
      <div>
        <div class="member-shop-preview__eyebrow">MEMBER SHOP</div>
        <h3>{{ property.title || '会员专享' }}</h3>
      </div>
      <span>会员精选</span>
    </header>
    <div v-if="loading" class="member-shop-preview__state">
      正在加载会员商品
    </div>
    <div v-else-if="failed" class="member-shop-preview__state" role="alert">
      会员商品预览加载失败
      <Button type="link" size="small" @click="refreshProducts">重试</Button>
    </div>
    <div v-else-if="!products.length" class="member-shop-preview__state">
      暂无已加入会员商城的商品
    </div>
    <div
      v-else
      class="member-shop-preview__grid"
      :class="{
        'member-shop-preview__grid--scroll':
          property.layoutType === 'horizSwiper',
      }"
      :style="{
        '--columns': columns,
        '--gap': `${property.space}px`,
        '--radius-top': `${property.borderRadiusTop}px`,
        '--radius-bottom': `${property.borderRadiusBottom}px`,
      }"
    >
      <article v-for="product in products" :key="product.id">
        <Image :src="product.picUrl" :preview="false" />
        <div class="member-shop-preview__name">{{ product.name }}</div>
        <div class="member-shop-preview__prices">
          <span>¥{{ fenToYuan(product.price || 0) }}</span>
          <small>会员专享商品</small>
        </div>
      </article>
    </div>
    <div
      v-if="property.showMore && products.length"
      class="member-shop-preview__more"
    >
      查看全部会员商品
    </div>
  </section>
</template>

<style scoped>
.member-shop-preview {
  padding: 16px;
  background: #fff;
}

.member-shop-preview__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.member-shop-preview__eyebrow {
  font-size: 10px;
  font-weight: 700;
  color: #687064;
}

.member-shop-preview h3 {
  margin: 3px 0 0;
  font-size: 18px;
  font-weight: 650;
}

.member-shop-preview__header > span,
.member-shop-preview__prices small {
  font-size: 11px;
  color: #8d2b25;
}

.member-shop-preview__grid {
  display: grid;
  grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
  gap: var(--gap);
}

.member-shop-preview__grid--scroll {
  grid-template-columns: none;
  grid-auto-columns: 132px;
  grid-auto-flow: column;
  overflow: hidden;
}

.member-shop-preview article {
  min-width: 0;
  overflow: hidden;
  background: #f7f8f5;
  border-radius: var(--radius-top) var(--radius-top) var(--radius-bottom)
    var(--radius-bottom);
}

.member-shop-preview article :deep(img) {
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
}

.member-shop-preview__name {
  padding: 8px 8px 0;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  white-space: nowrap;
}

.member-shop-preview__prices {
  display: flex;
  gap: 6px;
  align-items: baseline;
  padding: 4px 8px 8px;
  font-size: 13px;
  color: #8d2b25;
}

.member-shop-preview__state {
  padding: 24px 8px;
  font-size: 12px;
  color: #777;
  text-align: center;
}

.member-shop-preview__more {
  padding-top: 12px;
  font-size: 11px;
  color: #8d2b25;
  text-align: center;
}
</style>
