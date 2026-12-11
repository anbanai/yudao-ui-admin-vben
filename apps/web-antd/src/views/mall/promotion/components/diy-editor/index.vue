<script lang="ts" setup>
import type { NavigationBarProperty } from './components/mobile/navigation-bar/config';
import type { TabBarProperty } from './components/mobile/tab-bar/config';
import type {
  DiyComponent,
  DiyComponentLibrary,
  PageComponent,
  PageConfig,
} from './util';

import { computed, onBeforeUnmount, onMounted, ref, unref, watch } from 'vue';

import { Page, useVbenModal } from '@vben/common-ui';
import { IconifyIcon } from '@vben/icons';
import { cloneDeep, isEmpty, isString } from '@vben/utils';

import {
  Button,
  Card,
  Col,
  message,
  QRCode,
  Row,
  Tag,
  Tooltip,
} from 'ant-design-vue';
import draggable from 'vuedraggable';

import ComponentContainer from './components/component-container.vue';
import ComponentLibrary from './components/component-library.vue';
import MemberCenterPreview from './components/member-center-preview.vue';
import { componentConfigs, components } from './components/mobile';
import { migrateLegacyProductGroupComponent } from './components/mobile/component-migration';
import {
  isNavigationBarAlwaysShow,
  isNavigationBarShowType,
  component as NAVIGATION_BAR_COMPONENT,
} from './components/mobile/navigation-bar/config';
import {
  normalizeMemberCenter,
  component as PAGE_CONFIG_COMPONENT,
} from './components/mobile/page-config/config';
import {
  clampProductCategoryPageSize,
  getProductCategoryValidationError,
  normalizeCategoryIds,
  normalizeProductCategoryProperty,
} from './components/mobile/product-category/utils';
import {
  clampProductGroupPageSize,
  getProductGroupValidationError,
  normalizeGroupIds,
  normalizeProductGroupProperty,
} from './components/mobile/product-group/utils';
import {
  getProductListValidationError,
  normalizeProductListProperty,
} from './components/mobile/product-list/utils';
import { component as TAB_BAR_COMPONENT } from './components/mobile/tab-bar/config';
import TabBar from './components/mobile/tab-bar/index.vue';
import { MALL_DIY_ASSETS, normalizeMallDiyAssetUrls } from './static-assets';
import { getPageBackgroundStyle } from './util';

/** 页面装修详情页 */
defineOptions({
  name: 'DiyPageDetail',
  components,
});

/** 定义属性 */
const props = defineProps({
  memberCenter: Boolean,
  memberTabBar: { type: Object as () => TabBarProperty, default: undefined },
  modelValue: { type: [String, Object], required: true }, // 页面配置，支持 Json 字符串
  title: { type: String, default: '' }, // 标题
  libs: { type: Array<DiyComponentLibrary>, default: () => [] }, // 组件库
  showNavigationBar: { type: Boolean, default: true }, // 是否显示顶部导航栏
  showTabBar: { type: Boolean, default: false }, // 是否显示底部导航菜单
  showPageConfig: { type: Boolean, default: true }, // 是否显示页面配置
  previewUrl: { type: String, default: '' }, // 预览地址：提供了预览地址，才会显示预览按钮
});

const emits = defineEmits(['reset', 'save', 'update:modelValue']); // 工具栏操作

// TODO @xingyu：要不要加这个？ele 里是有这个的。
// const qrcode = useQRCode(props.previewUrl, {
//   errorCorrectionLevel: 'H',
//   margin: 4,
// }); // 预览二维码

const pageConfigComponent = ref<DiyComponent<any>>(
  cloneDeep(PAGE_CONFIG_COMPONENT),
); // 页面设置组件
const navigationBarComponent = ref<DiyComponent<any>>(
  cloneDeep(NAVIGATION_BAR_COMPONENT),
); // 顶部导航栏
const tabBarComponent = ref<DiyComponent<any>>(cloneDeep(TAB_BAR_COMPONENT)); // 底部导航菜单

const selectedComponent = ref<DiyComponent<any>>(); // 选中的组件，默认选中顶部导航栏
const selectedComponentIndex = ref<number>(-1); // 选中的组件索引
const pageComponents = ref<DiyComponent<any>[]>([]); // 组件列表

// 小程序个人中心以固定会员区替代这四类历史组件。
const hiddenMemberBlocks = new Set([
  'Divider',
  'UserCard',
  'UserOrder',
  'UserWallet',
]);
const availableLibs = computed(() =>
  props.memberCenter
    ? props.libs.map((group) => ({
        ...group,
        components: group.components.filter(
          (id) => !hiddenMemberBlocks.has(id),
        ),
      }))
    : props.libs,
);
let legacyBlocks: Array<{ index: number; item: PageComponent }> = [];
let lastEmitted: unknown;

// 兼容历史装修数据：旧版只有 alwaysShow，新增 showType 后统一转成枚举并继续输出 alwaysShow。
function normalizeNavigationBarProperty(property: NavigationBarProperty) {
  const navigationBarProperty = cloneDeep(property);
  if (!isNavigationBarShowType(navigationBarProperty.showType)) {
    navigationBarProperty.showType = isNavigationBarAlwaysShow(
      navigationBarProperty,
    )
      ? 'always'
      : 'scroll';
  }
  navigationBarProperty.alwaysShow =
    navigationBarProperty.showType === 'always';
  return navigationBarProperty;
}

/**
 * 监听传入的页面配置
 * 解析出 pageConfigComponent 页面整体的配置，navigationBarComponent、pageComponents、tabBarComponent 页面上、中、下的配置
 */
watch(
  () => props.modelValue,
  () => {
    if (props.modelValue === lastEmitted) return;
    const parsedModelValue =
      isString(props.modelValue) && !isEmpty(props.modelValue)
        ? (JSON.parse(props.modelValue) as PageConfig)
        : props.modelValue;
    const modelValue = normalizeMallDiyAssetUrls(parsedModelValue);
    // noinspection SuspiciousTypeOfGuard
    const pageProperty =
      (typeof modelValue !== 'string' && modelValue?.page) ||
      PAGE_CONFIG_COMPONENT.property;
    pageConfigComponent.value.property = props.memberCenter
      ? {
          ...pageProperty,
          memberCenter: normalizeMemberCenter(pageProperty.memberCenter),
        }
      : pageProperty;
    // noinspection SuspiciousTypeOfGuard
    navigationBarComponent.value.property = normalizeNavigationBarProperty(
      (typeof modelValue !== 'string' && modelValue?.navigationBar) ||
        NAVIGATION_BAR_COMPONENT.property,
    );
    // noinspection SuspiciousTypeOfGuard
    tabBarComponent.value.property =
      (typeof modelValue !== 'string' && modelValue?.tabBar) ||
      TAB_BAR_COMPONENT.property;
    // 查找对应的页面组件
    // noinspection SuspiciousTypeOfGuard
    legacyBlocks = [];
    pageComponents.value = (
      (typeof modelValue !== 'string' && modelValue?.components) ||
      []
    )
      .filter((item: PageComponent, index: number) => {
        if (props.memberCenter && hiddenMemberBlocks.has(item.id)) {
          legacyBlocks.push({ index, item });
          return false;
        }
        return true;
      })
      .map((item: PageComponent) => {
        const migratedItem = migrateLegacyProductGroupComponent(item);
        const component = componentConfigs[migratedItem.id];
        let property = migratedItem.property;
        if (migratedItem.id === 'ProductGroup') {
          property = normalizeProductGroupProperty(migratedItem.property);
        } else if (migratedItem.id === 'ProductCategory') {
          property = normalizeProductCategoryProperty(migratedItem.property);
        } else if (migratedItem.id === 'ProductList') {
          property = normalizeProductListProperty(migratedItem.property);
        }
        return { ...component, property };
      });
  },
  {
    immediate: true,
  },
);

/** 选择组件修改其属性后更新它的配置 */
watch(
  selectedComponent,
  (val: any) => {
    if (!val || selectedComponentIndex.value === -1) {
      return;
    }
    // 如果是基础设置页，默认选中的索引改成 -1，为了防止删除组件后切换到此页导致报错
    // https://gitee.com/yudaocode/yudao-ui-admin-vue3/pulls/792
    if (props.showTabBar) {
      selectedComponentIndex.value = -1;
    }
    pageComponents.value[selectedComponentIndex.value] =
      selectedComponent.value!;
  },
  { deep: true },
);

/** 保存 */
function handleSave() {
  for (const [index, component] of pageComponents.value.entries()) {
    let validationError: string | undefined;
    if (component.id === 'CouponCard') {
      const { couponIds, couponImages } = component.property;
      const missingId = (couponIds || []).find(
        (id: number) => !couponImages?.[id]?.trim(),
      );
      if (missingId !== undefined) {
        validationError = `请为优惠券（编号 ${missingId}）设置完整券面图`;
      }
    } else if (component.id === 'NewcomerCoupon') {
      const { templateId, style } = component.property;
      if (templateId && (style?.bgType !== 'img' || !style.bgImg?.trim())) {
        validationError =
          '请在首页新人券的「样式 → 组件背景 → 图片」设置完整券面图';
      }
    } else if (component.id === 'ProductGroup') {
      component.property.groupIds = normalizeGroupIds(
        component.property.groupIds || [],
      );
      component.property.pageSize = clampProductGroupPageSize(
        component.property.pageSize,
      );
      validationError = getProductGroupValidationError(component.property);
    } else if (component.id === 'ProductList') {
      if (component.property.sourceType === 'group') {
        component.property.groupIds = normalizeGroupIds(
          component.property.groupIds,
        );
        component.property.pageSize = clampProductGroupPageSize(
          component.property.pageSize ?? 10,
        );
      }
      validationError = getProductListValidationError(component.property);
    } else if (component.id === 'ProductCategory') {
      component.property.categoryIds = normalizeCategoryIds(
        component.property.categoryIds || [],
      );
      component.property.pageSize = clampProductCategoryPageSize(
        component.property.pageSize,
      );
      validationError = getProductCategoryValidationError(component.property);
    } else {
      continue;
    }
    if (validationError) {
      handleComponentSelected(component, index);
      message.warning(validationError);
      return;
    }
  }
  // 先同步编辑器内部已规范化的配置，保证外部保存拿到最新值
  pageConfigChange();
  emits('save');
}

/** 监听配置修改 */
function pageConfigChange() {
  const pageConfig = {
    page: pageConfigComponent.value.property,
    navigationBar: navigationBarComponent.value.property,
    tabBar: tabBarComponent.value.property,
    components: pageComponents.value.map((component) => {
      // 只保留 APP 有用的字段
      return { id: component.id, property: component.property };
    }),
  } as PageConfig;
  for (const { index, item } of legacyBlocks) {
    pageConfig.components.splice(index, 0, item);
  }
  if (!props.showTabBar) {
    delete pageConfig.tabBar;
  }
  // 发送数据更新通知
  const modelValue = isString(props.modelValue)
    ? JSON.stringify(pageConfig)
    : pageConfig;
  lastEmitted = modelValue;
  emits('update:modelValue', modelValue);
}

watch(
  () => [
    pageConfigComponent.value.property,
    navigationBarComponent.value.property,
    tabBarComponent.value.property,
    pageComponents.value,
  ],
  () => {
    pageConfigChange();
  },
  { deep: true },
);

/** 处理页面选中：显示属性表单 */
function handlePageSelected(event: any) {
  if (!props.showPageConfig) {
    return;
  }
  // 配置了样式 page-prop-area 的元素，才显示页面设置
  if (event?.target?.classList?.contains('page-prop-area')) {
    handleComponentSelected(unref(pageConfigComponent));
  }
}

/**
 * 选中组件
 *
 * @param component 组件
 * @param index 组件的索引
 */
function handleComponentSelected(
  component: DiyComponent<any>,
  index: number = -1,
) {
  // 使用深拷贝避免响应式追踪循环警告
  selectedComponent.value = component;
  selectedComponentIndex.value = index;
}

/** 选中顶部导航栏 */
function handleNavigationBarSelected() {
  handleComponentSelected(unref(navigationBarComponent));
}

/** 选中底部导航菜单 */
function handleTabBarSelected() {
  handleComponentSelected(unref(tabBarComponent));
}

/** 组件变动（拖拽） */
function handleComponentChange(dragEvent: any) {
  // 新增，即从组件库拖拽添加组件
  if (dragEvent.added) {
    const { element, newIndex } = dragEvent.added;
    handleComponentSelected(element, newIndex);
  } else if (dragEvent.moved) {
    // 拖拽排序
    const { newIndex } = dragEvent.moved;
    // 保持选中
    selectedComponentIndex.value = newIndex;
  }
}

/** 交换组件 */
function swapComponent(oldIndex: number, newIndex: number) {
  const temp = pageComponents.value[oldIndex]!;
  pageComponents.value[oldIndex] = pageComponents.value[newIndex]!;
  pageComponents.value[newIndex] = temp;
  // 保持选中
  selectedComponentIndex.value = newIndex;
}

/** 移动组件（上移、下移） */
function handleMoveComponent(index: number, direction: number) {
  const newIndex = index + direction;
  if (newIndex < 0 || newIndex >= pageComponents.value.length) {
    return;
  }
  swapComponent(index, newIndex);
}

/** 复制组件 */
function handleCopyComponent(index: number) {
  const component = pageComponents.value[index];
  if (component) {
    const clonedComponent = cloneDeep(component);
    clonedComponent.uid = Date.now();
    pageComponents.value.splice(index + 1, 0, clonedComponent);
  }
}

/** 删除组件 */
function handleDeleteComponent(index: number) {
  pageComponents.value.splice(index, 1);
  if (index < pageComponents.value.length) {
    // 1. 不是最后一个组件时，删除后选中下面的组件
    const bottomIndex = index;
    const component = pageComponents.value[bottomIndex];
    if (component) {
      handleComponentSelected(component, bottomIndex);
    }
  } else if (pageComponents.value.length > 0) {
    // 2. 不是第一个组件时，删除后选中上面的组件
    const topIndex = index - 1;
    const component = pageComponents.value[topIndex];
    if (component) {
      handleComponentSelected(component, topIndex);
    }
  } else {
    // 3. 组件全部删除之后，显示页面设置
    handleComponentSelected(unref(pageConfigComponent));
  }
}

/** 重置 */
function handleReset() {
  emits('reset');
}

const [PreviewModal, previewModalApi] = useVbenModal({
  showConfirmButton: false,
  showCancelButton: false,
  onCancel() {
    clearPreviewTimeout();
    previewStatus.value = 'idle';
    previewModalApi.close();
  },
});

type PreviewStatus = 'failed' | 'idle' | 'loaded' | 'loading';

const PREVIEW_TIMEOUT = 8000;
function isSameOriginPreviewUrl(url: string) {
  try {
    return new URL(url, window.location.href).origin === window.location.origin;
  } catch {
    return false;
  }
}

const previewStatus = ref<PreviewStatus>(
  props.previewUrl && isSameOriginPreviewUrl(props.previewUrl)
    ? 'loading'
    : 'failed',
);
let previewTimeout: ReturnType<typeof setTimeout> | undefined;

function clearPreviewTimeout() {
  if (previewTimeout) {
    clearTimeout(previewTimeout);
    previewTimeout = undefined;
  }
}

function markPreviewFailed() {
  clearPreviewTimeout();
  previewStatus.value = 'failed';
}

function startPreviewLoading() {
  clearPreviewTimeout();
  if (!props.previewUrl) {
    markPreviewFailed();
    return;
  }
  // Cross-origin documents cannot be inspected. Treat them as unavailable so
  // challenge pages or unrelated redirects are never shown in the editor.
  if (!isSameOriginPreviewUrl(props.previewUrl)) {
    markPreviewFailed();
    return;
  }
  previewStatus.value = 'loading';
  previewTimeout = setTimeout(markPreviewFailed, PREVIEW_TIMEOUT);
}

function handlePreviewLoad() {
  if (previewStatus.value !== 'loading') return;
  clearPreviewTimeout();
  previewStatus.value = 'loaded';
}

function handlePreviewError() {
  if (previewStatus.value !== 'loading') return;
  markPreviewFailed();
}

/** 预览 */
function handlePreview() {
  if (!props.memberCenter) startPreviewLoading();
  previewModalApi.open();
}

watch(
  () => props.previewUrl,
  () => {
    clearPreviewTimeout();
    previewStatus.value =
      props.previewUrl && isSameOriginPreviewUrl(props.previewUrl)
        ? 'loading'
        : 'failed';
  },
);

onBeforeUnmount(clearPreviewTimeout);

/** 设置默认选中的组件 */
function setDefaultSelectedComponent() {
  if (props.showPageConfig) {
    selectedComponent.value = unref(pageConfigComponent);
  } else if (props.showNavigationBar) {
    selectedComponent.value = unref(navigationBarComponent);
  } else if (props.showTabBar) {
    selectedComponent.value = unref(tabBarComponent);
  }
}

watch(
  () => [props.showPageConfig, props.showNavigationBar, props.showTabBar],
  () => setDefaultSelectedComponent(),
);

/** 初始化 */
onMounted(() => {
  setDefaultSelectedComponent();
});
</script>
<template>
  <Page auto-content-height>
    <!-- 顶部：工具栏 -->
    <Row class="flex max-h-12 rounded-lg bg-card">
      <!-- 左侧操作区 -->
      <Col :span="8">
        <slot name="toolBarLeft"></slot>
      </Col>
      <!-- 中心操作区 -->
      <Col :span="8">
        <span class="flex h-full items-center justify-center">{{ title }}</span>
      </Col>
      <!-- 右侧操作区 -->
      <Col :span="8">
        <Button.Group
          direction="vertical"
          size="large"
          class="flex justify-end"
        >
          <Tooltip title="重置">
            <Button @click="handleReset">
              <IconifyIcon class="size-5" icon="lucide:refresh-cw" />
            </Button>
          </Tooltip>
          <Tooltip v-if="memberCenter || previewUrl" title="预览">
            <Button @click="handlePreview">
              <IconifyIcon class="size-5" icon="lucide:eye" />
            </Button>
          </Tooltip>
          <Tooltip title="保存">
            <Button @click="handleSave">
              <IconifyIcon class="size-5" icon="lucide:check" />
            </Button>
          </Tooltip>
        </Button.Group>
      </Col>
    </Row>
    <!-- 中心区域 -->
    <Row class="mt-4 h-[calc(80vh)]">
      <!-- 左侧：组件库（ComponentLibrary） -->
      <Col :span="6">
        <ComponentLibrary
          v-if="libs && libs.length > 0"
          :list="availableLibs"
        />
      </Col>
      <!-- 中心：设计区域（ComponentContainer） -->
      <Col :span="12">
        <div
          class="editor-center relative flex max-h-[calc(80vh)] w-full flex-1 flex-col overflow-y-auto"
          @click="handlePageSelected"
        >
          <!-- 手机顶部 -->
          <div class="mx-auto flex w-96 flex-col">
            <!-- 手机顶部状态栏 -->
            <img alt="" class="h-6 bg-card" :src="MALL_DIY_ASSETS.statusBar" />
            <!-- 手机顶部导航栏 -->
            <ComponentContainer
              v-if="showNavigationBar && !memberCenter"
              :active="selectedComponent?.id === navigationBarComponent.id"
              :component="navigationBarComponent"
              :show-toolbar="false"
              class="cursor-pointer"
              @click="handleNavigationBarSelected"
            />
          </div>
          <!-- 绝对定位的组件：例如 弹窗、浮动按钮等 -->
          <div
            v-for="(component, index) in pageComponents"
            :key="index"
            @click="handleComponentSelected(component, index)"
          >
            <component
              :is="component.id"
              v-if="
                component.position === 'fixed' &&
                selectedComponent?.uid === component.uid
              "
              :property="component.property"
            />
          </div>
          <!-- 手机页面编辑区域 -->
          <div
            class="mx-auto min-h-full w-96 bg-no-repeat"
            :style="getPageBackgroundStyle(pageConfigComponent.property)"
          >
            <div
              class="relative my-0 min-h-full w-full items-center justify-center bg-auto bg-no-repeat"
            >
              <MemberCenterPreview
                v-if="memberCenter"
                :settings="pageConfigComponent.property.memberCenter"
              />
              <draggable
                v-model="pageComponents"
                :animation="200"
                :force-fallback="false"
                class="min-h-[70vh] w-full"
                filter=".component-toolbar"
                ghost-class="draggable-ghost"
                group="component"
                item-key="index"
                @change="handleComponentChange"
              >
                <template #item="{ element, index }">
                  <ComponentContainer
                    v-if="!element.position || element.position === 'center'"
                    :active="selectedComponentIndex === index"
                    :can-move-down="index < pageComponents.length - 1"
                    :can-move-up="index > 0"
                    :component="element"
                    @click="handleComponentSelected(element, index)"
                    @copy="handleCopyComponent(index)"
                    @delete="handleDeleteComponent(index)"
                    @move="
                      (direction: number) =>
                        handleMoveComponent(index, direction)
                    "
                  />
                </template>
              </draggable>
            </div>
          </div>
          <div
            v-if="memberCenter && memberTabBar"
            class="sticky bottom-0 z-10 mx-auto w-96"
          >
            <TabBar :property="memberTabBar" active-path="/pages/index/user" />
          </div>
          <!-- 手机底部导航 -->
          <div
            v-if="showTabBar"
            class="bottom-2 mx-auto mb-2 w-96 cursor-pointer"
          >
            <ComponentContainer
              :active="selectedComponent?.id === tabBarComponent.id"
              :component="tabBarComponent"
              :show-toolbar="false"
              @click="handleTabBarSelected"
            />
          </div>
          <!-- 固定布局的组件 操作按钮区 -->
          <div class="absolute right-4 top-0 flex flex-col gap-2">
            <Tag
              v-if="showPageConfig"
              :color="
                selectedComponent?.uid === pageConfigComponent.uid
                  ? 'blue'
                  : 'default'
              "
              class="cursor-pointer"
              size="large"
              @click="handleComponentSelected(pageConfigComponent)"
            >
              <IconifyIcon
                :icon="pageConfigComponent.icon"
                class="mr-2 size-4"
              />
              <span>{{ pageConfigComponent.name }}</span>
            </Tag>
            <template v-for="(component, index) in pageComponents" :key="index">
              <Tag
                v-if="component.position === 'fixed'"
                :color="
                  selectedComponent?.uid === component.uid ? 'blue' : 'default'
                "
                closable
                class="cursor-pointer"
                size="large"
                @click="handleComponentSelected(component)"
                @close="handleDeleteComponent(index)"
              >
                <IconifyIcon :icon="component.icon" class="size-4" />
                <span>{{ component.name }}</span>
              </Tag>
            </template>
          </div>
        </div>
      </Col>
      <!-- 右侧：属性面板（ComponentContainerProperty） -->
      <Col :span="6" v-if="selectedComponent?.property">
        <Card
          class="h-[calc(80vh)] px-2 py-4"
          :body-style="{ padding: 0 }"
          :head-style="{ padding: 0, minHeight: '40px' }"
        >
          <!-- 组件名称 -->
          <template #title>
            <div class="flex h-8 items-center gap-1">
              <IconifyIcon :icon="selectedComponent?.icon" color="gray" />
              <span>{{ selectedComponent?.name }}</span>
            </div>
          </template>
          <div
            class="property mt-0 max-h-[calc(80vh-100px)] overflow-y-auto p-4"
          >
            <component
              :is="`${selectedComponent?.id}Property`"
              :key="selectedComponent?.uid || selectedComponent?.id"
              v-model="selectedComponent.property"
            />
          </div>
        </Card>
      </Col>
    </Row>

    <!-- 预览弹框 -->
    <PreviewModal
      :title="memberCenter ? '个人中心预览' : '商城 H5 预览'"
      class="w-[700px]"
    >
      <div v-if="memberCenter" class="mx-auto flex h-[667px] w-96 flex-col">
        <div
          class="flex-1 overflow-auto"
          :style="getPageBackgroundStyle(pageConfigComponent.property)"
        >
          <MemberCenterPreview
            :settings="pageConfigComponent.property.memberCenter"
          />
          <template v-for="(block, index) in pageComponents" :key="index">
            <ComponentContainer
              v-if="!block.position || block.position === 'center'"
              :component="block"
              :show-toolbar="false"
              class="member-preview-block"
            />
          </template>
        </div>
        <TabBar
          v-if="memberTabBar"
          :property="memberTabBar"
          active-path="/pages/index/user"
        />
      </div>
      <div v-else class="flex flex-wrap justify-around gap-8">
        <div
          class="relative h-[667px] w-96 overflow-hidden rounded-lg border-4 border-solid bg-background p-0.5"
        >
          <iframe
            :key="previewUrl"
            v-if="
              previewUrl &&
              (previewStatus === 'loading' || previewStatus === 'loaded')
            "
            :src="previewUrl"
            class="h-full w-full rounded-md border-0"
            :class="{ invisible: previewStatus !== 'loaded' }"
            @error="handlePreviewError"
            @load="handlePreviewLoad"
          ></iframe>
          <div
            v-if="previewStatus !== 'loaded'"
            class="absolute inset-0 flex flex-col gap-4 bg-background p-6"
            role="status"
            aria-live="polite"
          >
            <div class="h-8 w-3/5 animate-pulse rounded bg-muted"></div>
            <div class="h-32 animate-pulse rounded bg-muted"></div>
            <div class="h-4 w-4/5 animate-pulse rounded bg-muted"></div>
            <div class="h-4 w-3/5 animate-pulse rounded bg-muted"></div>
            <div class="h-48 animate-pulse rounded bg-muted"></div>
            <div
              v-if="previewStatus === 'failed'"
              class="absolute inset-x-4 top-1/2 -translate-y-1/2 text-center text-sm text-muted-foreground"
            >
              当前预览地址不可用，请检查配置后重试
            </div>
          </div>
        </div>
        <div
          v-if="previewStatus === 'loading' || previewStatus === 'loaded'"
          class="flex flex-col"
        >
          <div class="text-base">手机扫码预览</div>
          <QRCode :value="previewUrl" error-level="H" />
        </div>
      </div>
    </PreviewModal>
  </Page>
</template>

<style scoped>
.member-preview-block {
  cursor: default;
}

.member-preview-block :deep(.component-wrap) {
  display: none;
}
</style>
