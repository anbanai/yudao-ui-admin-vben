import type { DiyComponent } from '../../../types';

export interface MemberCenterShortcut {
  key: string;
  title: string;
  section: 'app' | 'member' | 'order';
  path?: string;
  icon?: string;
  count?: string;
  orderType?: number;
  visible: boolean;
}

export interface MemberCenterProperty {
  shortcuts: MemberCenterShortcut[];
}

export const DEFAULT_MEMBER_CENTER: MemberCenterProperty = {
  shortcuts: [
    {
      key: 'points',
      title: '我的积分',
      section: 'member',
      icon: '',
      path: '/pages/user/wallet/score',
      visible: true,
    },
    {
      key: 'benefits',
      title: '我的权益',
      section: 'member',
      icon: '',
      path: '/pages/user/benefits/index',
      visible: true,
    },
    {
      key: 'coupon',
      title: '优惠券',
      section: 'member',
      icon: '',
      path: '/pages/coupon/list',
      visible: true,
    },
    {
      key: 'checkin',
      title: '签到领积分',
      section: 'member',
      icon: '',
      path: '/pages/app/sign',
      visible: true,
    },
    {
      key: 'waiting-payment',
      title: '待付款',
      section: 'order',
      icon: '',
      count: 'unpaidCount',
      orderType: 1,
      visible: true,
    },
    {
      key: 'waiting-shipment',
      title: '待发货',
      section: 'order',
      icon: '',
      count: 'undeliveredCount',
      orderType: 2,
      visible: true,
    },
    {
      key: 'waiting-receipt',
      title: '待收货',
      section: 'order',
      icon: '',
      count: 'deliveredCount',
      orderType: 3,
      visible: true,
    },
    {
      key: 'review',
      title: '待/已评价',
      section: 'order',
      icon: '',
      count: 'uncommentedCount',
      orderType: 4,
      visible: true,
    },
    {
      key: 'refund',
      title: '退款/售后',
      section: 'order',
      icon: '',
      count: 'afterSaleCount',
      path: '/pages/order/aftersale/list',
      visible: true,
    },
    {
      key: 'group-buy',
      title: '我的团购',
      section: 'app',
      icon: '',
      path: '/pages/activity/groupon/order',
      visible: true,
    },
    {
      key: 'footprints',
      title: '我的足迹',
      section: 'app',
      icon: '',
      path: '/pages/user/goods-log',
      visible: true,
    },
    {
      key: 'customer-service',
      title: '联系客服',
      section: 'app',
      icon: '',
      path: '/pages/public/faq',
      visible: true,
    },
    {
      key: 'address',
      title: '收货地址',
      section: 'app',
      icon: '',
      path: '/pages/user/address/list',
      visible: true,
    },
    {
      key: 'profile',
      title: '个人信息',
      section: 'app',
      icon: '',
      path: '/pages/user/info',
      visible: true,
    },
  ],
};

export function normalizeMemberCenter(
  value?:
    | null
    | (Partial<MemberCenterProperty> & {
        profileBackground?: string;
        registerBanner?: string;
      }),
): MemberCenterProperty {
  const incoming = Array.isArray(value?.shortcuts)
    ? value.shortcuts
    : DEFAULT_MEMBER_CENTER.shortcuts;
  const normalized = {
    ...DEFAULT_MEMBER_CENTER,
    ...value,
    shortcuts: incoming.map((item) => ({ ...item })),
  };
  Reflect.deleteProperty(normalized, 'profileBackground');
  Reflect.deleteProperty(normalized, 'registerBanner');
  return normalized;
}

/** 页面设置属性 */
export interface PageConfigProperty {
  description: string; // 页面描述
  backgroundColor: string; // 页面背景颜色
  backgroundImage: string; // 页面背景图片
  memberCenter?: MemberCenterProperty;
}

/** 定义页面组件 */
export const component = {
  id: 'PageConfig',
  name: '页面设置',
  icon: 'lucide:file-text',
  property: {
    description: '',
    backgroundColor: '#f5f5f5',
    backgroundImage: '',
    memberCenter: DEFAULT_MEMBER_CENTER,
  },
} as DiyComponent<PageConfigProperty>;
