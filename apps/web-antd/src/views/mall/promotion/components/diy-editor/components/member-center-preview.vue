<script setup lang="ts">
import { computed } from 'vue';

import { IconifyIcon } from '@vben/icons';

import { MALL_DIY_ASSETS, mallStaticAsset } from '../static-assets';
import { DEFAULT_MEMBER_CENTER } from './mobile/page-config/config';

const props = withDefaults(
  defineProps<{ settings?: typeof DEFAULT_MEMBER_CENTER }>(),
  {
    settings: () => ({
      ...DEFAULT_MEMBER_CENTER,
      shortcuts: DEFAULT_MEMBER_CENTER.shortcuts.map((item) => ({ ...item })),
    }),
  },
);
const shortcuts = computed(() =>
  props.settings.shortcuts.filter((item) => item.visible !== false),
);
const memberShortcuts = computed(() =>
  shortcuts.value.filter((item) => item.section === 'member'),
);
const orderShortcuts = computed(() =>
  shortcuts.value.filter((item) => item.section === 'order'),
);
const appShortcuts = computed(() =>
  shortcuts.value.filter((item) => item.section === 'app'),
);
</script>

<template>
  <section aria-label="个人中心游客预览" class="member-preview">
    <header
      class="relative flex h-11 items-center justify-center bg-white text-base"
    >
      <IconifyIcon
        icon="lucide:house"
        class="absolute left-2 size-7 rounded-full border p-1"
      />
      个人中心
      <img
        alt=""
        :src="MALL_DIY_ASSETS.appNavBarMp"
        class="absolute right-1.5 h-[30px] w-[86px]"
      />
    </header>
    <div
      class="relative profile-header"
      :style="
        settings.profileBackground
          ? { backgroundImage: `url(${settings.profileBackground})` }
          : undefined
      "
    >
      <div class="profile">
        <img
          alt=""
          :src="mallStaticAsset('img/shop/default_avatar.png')"
          class="avatar"
        />
        <span>游客1782886...</span>
      </div>
    </div>
    <div
      class="relative member-promo"
      :style="
        settings.registerBanner
          ? { backgroundImage: `url(${settings.registerBanner})` }
          : undefined
      "
    >
      <div class="promo-copy">
        <strong>注册会员 尊享权益</strong>
        <span>限时专属新人礼 | 新人专属积分 | 15项会员权益</span>
      </div>
      <span class="register">去注册 <b>›</b></span>
    </div>
    <div v-if="memberShortcuts.length" class="shortcut-panel member-shortcuts">
      <div class="shortcuts four-columns">
        <div
          v-for="item in memberShortcuts"
          :key="item.key"
          class="shortcut-item"
        >
          <img v-if="item.icon" alt="" :src="item.icon" />
          <span v-else class="icon-placeholder"></span>
          {{ item.title }}
        </div>
      </div>
    </div>
    <div class="orders">
      <div class="flex items-center justify-between">
        我的订单 <span class="text-xs text-neutral-400">全部 ›</span>
      </div>
      <div class="shortcuts">
        <div
          v-for="item in orderShortcuts"
          :key="item.key"
          class="flex flex-col items-center justify-center"
        >
          <img v-if="item.icon" alt="" :src="item.icon" />
          <span v-else class="icon-placeholder"></span>
          {{ item.title }}
        </div>
      </div>
    </div>
    <div v-if="appShortcuts.length" class="orders app-shortcuts">
      <div class="section-heading">我的应用</div>
      <div class="shortcuts">
        <div
          v-for="item in appShortcuts"
          :key="item.key"
          class="flex flex-col items-center justify-center"
        >
          <img v-if="item.icon" alt="" :src="item.icon" />
          <span v-else class="icon-placeholder"></span>
          {{ item.title }}
        </div>
      </div>
    </div>
    <div class="member-level">
      <div>
        <strong>好茶引力</strong>
        <div>登录查看会员等级</div>
      </div>
      <div class="member-points">
        可用积分 --
        <div>查看等级卡</div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.member-preview {
  container-type: inline-size;
  line-height: 1.4;
  color: #171513;
}

.profile {
  position: absolute;
  top: 6.4cqw;
  left: 2.93cqw;
  display: flex;
  gap: 2.93cqw;
  align-items: center;
  font-size: 5.33cqw;
}

.profile-header {
  height: 24.2cqw;
  background: #f4eadc;
  background-position: center;
  background-size: cover;
}

.avatar {
  width: 14.4cqw;
  height: 14.4cqw;
  border-radius: 50%;
}

.register {
  position: absolute;
  top: 43%;
  right: 9.87cqw;
  display: flex;
  gap: 1.33cqw;
  align-items: center;
  font-size: 3.2cqw;
  color: #765035;
  transform: translateY(-50%);
}

.register b {
  width: 3.33cqw;
  line-height: 3.33cqw;
  color: white;
  text-align: center;
  background: #765035;
  border-radius: 50%;
}

.member-promo {
  position: relative;
  height: 20.3cqw;
  margin: 0 6cqw;
  overflow: hidden;
  color: #765035;
  background-color: #f6c58e;
  background-position: center;
  background-size: cover;
  border-radius: 3.2cqw;
}

.promo-copy {
  position: absolute;
  top: 2.8cqw;
  left: 4cqw;
  display: grid;
  gap: 1.2cqw;
  font-size: 3cqw;
}

.promo-copy strong {
  font-size: 4.2cqw;
}

.orders {
  padding: 2.67cqw 3.73cqw 3.2cqw;
  margin: 0 2.67cqw;
  font-size: 3.73cqw;
  background: white;
  border-radius: 3.73cqw;
  box-shadow: 0 2px 6px rgb(63 48 29 / 9%);
}

.shortcut-panel {
  padding: 2.67cqw 3.73cqw;
  margin: 2.67cqw;
  background: white;
  border-radius: 3.73cqw;
}

.app-shortcuts {
  margin-top: 2.67cqw;
}

.section-heading {
  margin-bottom: 2cqw;
  font-size: 3.73cqw;
}

.shortcuts {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  row-gap: 3.2cqw;
  margin-top: 2.13cqw;
  font-size: 3.2cqw;
  white-space: nowrap;
}

.shortcuts img {
  width: 9.87cqw;
  height: 9.87cqw;
  object-fit: contain;
}

.four-columns {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.icon-placeholder {
  width: 9.87cqw;
  height: 9.87cqw;
  margin-bottom: 1cqw;
  background: #fff1df;
  border-radius: 2cqw;
}

.member-level {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4cqw;
  margin: 2.67cqw 2.67cqw 0;
  font-size: 3.2cqw;
  background: white;
  border-radius: 3.73cqw;
  box-shadow: 0 2px 6px rgb(63 48 29 / 9%);
}

.member-level strong {
  font-size: 4.8cqw;
}

.member-points {
  text-align: right;
}
</style>
