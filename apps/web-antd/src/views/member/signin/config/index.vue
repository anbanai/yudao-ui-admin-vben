<script lang="ts" setup>
import type { MemberSignInConfigApi } from '#/api/member/signin/config';

import { computed, onMounted, ref } from 'vue';

import { Page } from '@vben/common-ui';

import { message } from 'ant-design-vue';

import { getSignInRule, saveSignInRule } from '#/api/member/signin/config';

const loading = ref(false);
const saving = ref(false);
const rule = ref<MemberSignInConfigApi.SignInRule>({
  mode: 2,
  cycleType: 1,
  cycleDays: undefined,
  dailyPoint: 5,
  dailyExperience: 0,
  ruleDescription:
    '1. 每日签到可以获得日签奖励，在单个周期内连续签到可以获得连签奖励，同1个周期内最多可领取1次；\n2. 每日最多可签到1次，断签则会重新计算连签天数；\n3. 活动以及奖励最终解释权归商家所有。',
  entryEnabled: 0,
  status: 0,
  rewards: [
    { continuousDay: 10, point: 66, experience: 0, claimLimit: 1, status: 0 },
  ],
});

function formatDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}

function addDays(date: Date, days: number) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

const periodPreview = computed(() => {
  if (rule.value.mode !== 2) return null;
  const today = new Date();
  let periodStart: Date;
  let periodEnd: Date;
  if (rule.value.cycleType === 1) {
    periodStart = new Date(today.getFullYear(), today.getMonth(), 1);
    periodEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  } else {
    const cycleDays = Math.max(1, Number(rule.value.cycleDays || 1));
    const todayUtc = Date.UTC(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
    );
    const epochDays = Math.floor(todayUtc / 86_400_000);
    const offset = ((epochDays % cycleDays) + cycleDays) % cycleDays;
    periodStart = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - offset,
    );
    periodEnd = addDays(periodStart, cycleDays - 1);
  }
  const nextStart = addDays(periodEnd, 1);
  const nextEnd =
    rule.value.cycleType === 1
      ? new Date(nextStart.getFullYear(), nextStart.getMonth() + 1, 0)
      : addDays(nextStart, Math.max(1, Number(rule.value.cycleDays || 1)) - 1);
  return {
    current: `${formatDate(periodStart)} 至 ${formatDate(periodEnd)}`,
    next: `${formatDate(nextStart)} 至 ${formatDate(nextEnd)}`,
  };
});

function addReward() {
  const last = rule.value.rewards.at(-1);
  rule.value.rewards.push({
    continuousDay: (last?.continuousDay || 0) + 1,
    point: 0,
    experience: 0,
    claimLimit: 1,
    status: 0,
  });
}

function removeReward(index: number) {
  rule.value.rewards.splice(index, 1);
}

async function loadRule() {
  loading.value = true;
  try {
    const data = await getSignInRule();
    if (data) rule.value = data;
  } finally {
    loading.value = false;
  }
}

async function save() {
  if (rule.value.rewards.length === 0) {
    message.error('请至少配置一条连签奖励');
    return;
  }
  if (
    rule.value.cycleType === 2 &&
    (!rule.value.cycleDays || rule.value.cycleDays < 1)
  ) {
    message.error('自定义周期天数必须大于 0');
    return;
  }
  saving.value = true;
  try {
    await saveSignInRule(rule.value);
    message.success('签到规则保存成功');
    await loadRule();
  } finally {
    saving.value = false;
  }
}

onMounted(loadRule);
</script>

<template>
  <Page auto-content-height class="sign-in-config-page">
    <a-card title="签到活动配置" :loading="loading">
      <a-form layout="vertical">
        <a-row :gutter="24">
          <a-col :span="8">
            <a-form-item label="签到模式">
              <a-radio-group v-model:value="rule.mode">
                <a-radio :value="1">日签到</a-radio>
                <a-radio :value="2">周期签到</a-radio>
              </a-radio-group>
            </a-form-item>
          </a-col>
          <a-col :span="8" v-if="rule.mode === 2">
            <a-form-item label="周期类型">
              <a-radio-group v-model:value="rule.cycleType">
                <a-radio :value="1">自然月</a-radio>
                <a-radio :value="2">自定义周期</a-radio>
              </a-radio-group>
            </a-form-item>
          </a-col>
          <a-col :span="8" v-if="rule.mode === 2 && rule.cycleType === 2">
            <a-form-item label="周期天数">
              <a-input-number
                v-model:value="rule.cycleDays"
                :min="1"
                class="w-full"
              />
            </a-form-item>
          </a-col>
        </a-row>
        <div v-if="periodPreview" class="period-preview">
          当前周期：{{ periodPreview.current }}，下个周期：{{
            periodPreview.next
          }}
        </div>
        <a-row :gutter="24">
          <a-col :span="8">
            <a-form-item label="每日签到奖励积分">
              <a-input-number
                v-model:value="rule.dailyPoint"
                :min="0"
                class="w-full"
              />
            </a-form-item>
          </a-col>
          <a-col :span="8">
            <a-form-item label="每日签到奖励经验">
              <a-input-number
                v-model:value="rule.dailyExperience"
                :min="0"
                class="w-full"
              />
            </a-form-item>
          </a-col>
          <a-col :span="8">
            <a-form-item label="活动状态">
              <a-switch
                v-model:checked="rule.status"
                :checked-value="0"
                :un-checked-value="1"
                checked-children="开启"
                un-checked-children="关闭"
              />
            </a-form-item>
          </a-col>
        </a-row>
      </a-form>
    </a-card>

    <a-card title="规则说明与入口设置" class="mt-4">
      <a-form layout="vertical">
        <a-form-item label="规则说明">
          <a-textarea
            v-model:value="rule.ruleDescription"
            :rows="5"
            :maxlength="2000"
            show-count
          />
        </a-form-item>
        <a-form-item label="入口设置">
          <a-checkbox
            :checked="rule.entryEnabled === 0"
            @change="rule.entryEnabled = $event.target.checked ? 0 : 1"
          >
            未签到用户每日第 1 次访问店铺主页时弹出签到弹窗（H5、小程序均可用）
          </a-checkbox>
        </a-form-item>
      </a-form>
    </a-card>

    <a-card title="连续签到奖励" class="mt-4">
      <template #extra>
<a-button type="primary" ghost @click="addReward">
新增奖励
</a-button>
</template>
      <a-table
        :data-source="rule.rewards"
        :pagination="false"
        row-key="continuousDay"
      >
        <a-table-column title="连续签到天数" key="continuousDay">
          <template #default="{ record }">
<a-input-number v-model:value="record.continuousDay" :min="1" />
</template>
        </a-table-column>
        <a-table-column title="额外积分" key="point">
          <template #default="{ record }">
<a-input-number v-model:value="record.point" :min="0" />
</template>
        </a-table-column>
        <a-table-column title="额外经验" key="experience">
          <template #default="{ record }">
<a-input-number v-model:value="record.experience" :min="0" />
</template>
        </a-table-column>
        <a-table-column title="领取限制" key="claimLimit">
          <template #default="{ record }">
            <a-select v-model:value="record.claimLimit" style="width: 140px">
              <a-select-option :value="1">每周期一次</a-select-option>
              <a-select-option :value="0">无限制</a-select-option>
            </a-select>
          </template>
        </a-table-column>
        <a-table-column title="操作" key="action">
          <template #default="{ index }">
<a-button danger type="link" @click="removeReward(index)">
删除
</a-button>
</template>
        </a-table-column>
      </a-table>
      <div class="mt-4 text-gray-500">
        达到连续签到天数后发放奖励。活动周期内同一条奖励最多领取一次，新增奖励不会补发历史奖励。
      </div>
    </a-card>

    <div class="period-preview mt-4">
      超过当前周期天数的连签奖励不会向用户展示，也不会发放。新增奖励不会补发历史奖励。
    </div>
    <div class="mt-4 flex justify-end">
      <a-button type="primary" :loading="saving" @click="save">
保存配置
</a-button>
    </div>
  </Page>
</template>

<style scoped>
.period-preview {
  font-size: 13px;
  color: #8c8c8c;
}
</style>
