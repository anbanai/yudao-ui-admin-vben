export const SF_SHIPPING_PRODUCTS = [
  { label: '电商标快', value: '247' },
  { label: '顺丰标快', value: '2' },
  { label: '顺丰特快', value: '1' },
];

export const SF_RETURN_PRODUCTS = [
  { label: '顺丰标快', value: '2' },
  { label: '电商标快', value: '247' },
];

export function sfShippingProductName(serviceCode?: null | string): string {
  if (!serviceCode) return '—';
  return (
    SF_SHIPPING_PRODUCTS.find(({ value }) => value === serviceCode)?.label ??
    serviceCode
  );
}
