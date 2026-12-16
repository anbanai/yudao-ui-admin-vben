<script lang="ts" setup>
import type { YouzanCustomerImportPreview } from '#/api/member/youzan-import';

import { computed } from 'vue';

import { Alert } from 'ant-design-vue';

const props = defineProps<{
  invalidCount: number;
  rows: YouzanCustomerImportPreview['rows'];
  totalRows: number;
}>();

// 确认后，校验通过行的处理结果会改写，校验失败行则保留原原因。
const passedOutcomes = new Set([
  '会员手机号已变化，跳过',
  '会员账号已停用，跳过',
  '历史快照已处理，跳过',
  '已导入现有会员',
  '未匹配到现有会员，跳过',
  '来源快照已变化，仅报告',
  '确认后按手机号匹配会员',
  '重复快照，跳过',
]);

const reasons = computed(() => {
  if (props.rows?.length !== props.totalRows) return [];
  const counts = new Map<string, number>();
  let total = 0;
  for (const row of props.rows) {
    const outcome = row?.outcome?.trim();
    if (!outcome) return [];
    if (passedOutcomes.has(outcome)) continue;
    counts.set(outcome, (counts.get(outcome) ?? 0) + 1);
    total++;
  }
  // 旧批次明细不全或处理结果不同，避免把成功行误计为跳过。
  if (total !== props.invalidCount) return [];
  return [...counts.entries()].toSorted((a, b) => b[1] - a[1]);
});
</script>

<template>
  <Alert v-if="invalidCount > 0" class="mb-3" type="warning" show-icon>
    <template #message>
      <div class="flex flex-wrap gap-x-5 gap-y-1">
        <strong>校验跳过原因（共 {{ invalidCount }} 行）</strong>
        <ul
          v-if="reasons.length"
          aria-label="校验跳过原因"
          class="m-0 flex list-none flex-wrap gap-x-5 gap-y-1 p-0"
        >
          <li v-for="[reason, count] in reasons" :key="reason">
            <span>{{ reason }}：</span>
            <strong class="whitespace-nowrap">{{ count }} 行</strong>
          </li>
        </ul>
        <span v-else>无法完整统计跳过原因，请核对原始文件和批次明细。</span>
      </div>
    </template>
  </Alert>
</template>
