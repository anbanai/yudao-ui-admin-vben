import type { MallSpuApi } from '#/api/mall/product/spu';

import { computed, ref } from 'vue';

import { getSimpleBrandList } from '#/api/mall/product/brand';

export function useMerchantBrands(writeBrand: (id?: number) => Promise<void>) {
  const merchant = ref<number>();
  const options = ref<{ label: string; value: number }[]>([]);
  const status = ref<'error' | 'idle' | 'loading' | 'ready'>('idle');
  const replaced = ref(false);
  let version = 0;

  const empty = computed(
    () => status.value === 'ready' && !options.value.length,
  );
  const blocked = computed(
    () => status.value === 'loading' || status.value === 'error' || empty.value,
  );
  const placeholder = computed(() => {
    if (status.value === 'idle') return '请先选择所属商家';
    if (status.value === 'loading') return '正在加载商品品牌';
    if (status.value === 'error') return '品牌加载失败';
    return empty.value ? '该商家暂无启用品牌' : '请选择该商家的商品品牌';
  });

  async function load(
    { merchantId, brandId }: Pick<MallSpuApi.Spu, 'brandId' | 'merchantId'>,
    savedBrandId?: number,
  ) {
    const request = ++version;
    merchant.value = merchantId;
    options.value = [];
    replaced.value = false;
    if (merchantId == null) {
      status.value = 'idle';
      return;
    }
    status.value = 'loading';
    try {
      const brands = await getSimpleBrandList({ merchantId });
      if (request !== version) return;
      options.value = brands.flatMap(({ id, name }) =>
        id == null ? [] : [{ label: name, value: id }],
      );
      const matching = options.value.find(
        ({ value }) => String(value) === String(brandId),
      );
      const selected =
        matching ?? (options.value.length === 1 ? options.value[0] : undefined);
      if (selected?.value !== brandId) {
        await writeBrand(selected?.value);
        if (request !== version) return;
        const previous = brandId ?? savedBrandId;
        replaced.value =
          previous != null &&
          !!selected &&
          String(previous) !== String(selected.value);
      }
      status.value = 'ready';
    } catch {
      if (request === version) status.value = 'error';
    }
  }

  function hasSelection({ merchantId, brandId }: MallSpuApi.Spu) {
    return (
      status.value === 'ready' &&
      merchant.value === merchantId &&
      options.value.some(({ value }) => String(value) === String(brandId))
    );
  }

  return {
    blocked,
    empty,
    hasSelection,
    load,
    options,
    placeholder,
    replaced,
    status,
  };
}
