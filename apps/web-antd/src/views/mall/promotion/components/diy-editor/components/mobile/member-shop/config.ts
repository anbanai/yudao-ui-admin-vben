import type { ComponentStyle, DiyComponent } from '../../../util';

export interface MemberShopProperty {
  title: string;
  pageSize: number;
  sortType: 'default' | 'latest' | 'priceAsc' | 'priceDesc' | 'sales';
  layoutType: 'horizSwiper' | 'threeCol' | 'twoCol';
  showMore: boolean;
  borderRadiusTop: number;
  borderRadiusBottom: number;
  space: number;
  style: ComponentStyle;
}

export const component = {
  id: 'MemberShop',
  name: '会员商城商品',
  icon: 'lucide:badge-percent',
  property: {
    title: '会员专享',
    pageSize: 12,
    sortType: 'default',
    layoutType: 'twoCol',
    showMore: true,
    borderRadiusTop: 8,
    borderRadiusBottom: 8,
    space: 8,
    style: {
      bgType: 'color',
      bgColor: '',
      marginLeft: 8,
      marginRight: 8,
      marginBottom: 8,
    } as ComponentStyle,
  },
} as DiyComponent<MemberShopProperty>;
