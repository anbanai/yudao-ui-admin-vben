import { component } from '#/views/mall/promotion/components/diy-editor/components/mobile/member-shop/config';

export function createMemberShopPageProperty() {
  return JSON.stringify({
    components: [
      {
        id: component.id,
        property: component.property,
      },
    ],
  });
}
