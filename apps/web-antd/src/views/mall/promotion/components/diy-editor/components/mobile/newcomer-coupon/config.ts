import type { ComponentStyle, DiyComponent } from '../../../util';
export interface NewcomerCouponProperty {
  templateId?: number;
  style: ComponentStyle;
}
export const component = {
  id: 'NewcomerCoupon',
  name: '首页新人券',
  icon: 'lucide:ticket',
  property: {
    templateId: undefined,
    style: {
      bgType: 'color',
      bgColor: '#fff7ed',
      marginBottom: 8,
    } as ComponentStyle,
  },
} as DiyComponent<NewcomerCouponProperty>;
