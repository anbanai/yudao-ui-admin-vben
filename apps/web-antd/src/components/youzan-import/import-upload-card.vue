<script setup lang="ts">
import { ref } from 'vue';

import { Button, Card, Form, FormItem, Upload } from 'ant-design-vue';

const props = withDefaults(
  defineProps<{
    busy: boolean;
    file?: File;
    fileType?: 'csv' | 'xlsx';
    maxSizeMB?: number;
  }>(),
  {
    file: undefined,
    fileType: 'xlsx',
    maxSizeMB: 4,
  },
);

const emit = defineEmits<{
  file: [file?: File];
  preview: [];
}>();
const invalidFile = ref(false);

function selectFile(file: File) {
  invalidFile.value =
    !file.name.toLowerCase().endsWith(`.${props.fileType}`) ||
    file.size > props.maxSizeMB * 1_000_000 ||
    file.size === 0;
  emit('file', invalidFile.value ? undefined : file);
  return false;
}
</script>

<template>
  <Card
    :title="fileType === 'csv' ? '上传有赞客户 CSV' : '上传 Excel'"
    class="max-w-4xl"
  >
    <Form layout="vertical">
      <FormItem
        :label="fileType === 'csv' ? '有赞导出 CSV 文件' : 'Excel 文件'"
        :help="
          invalidFile
            ? `请选择不超过 ${props.maxSizeMB} MB 的非空 .${fileType} 文件`
            : fileType === 'csv'
              ? `仅支持有赞导出的 .csv 文件，最大 ${props.maxSizeMB} MB`
              : `仅支持 .xlsx，最大 ${props.maxSizeMB} MB`
        "
        :validate-status="invalidFile ? 'error' : undefined"
      >
        <div class="flex flex-wrap items-center gap-3">
          <Upload
            :accept="`.${fileType}`"
            :before-upload="selectFile"
            :disabled="busy"
            :show-upload-list="false"
          >
            <Button :disabled="busy">
              {{ file ? '更换文件' : '选择文件' }}
            </Button>
          </Upload>
          <span v-if="file" class="break-all">{{ file.name }}</span>
        </div>
      </FormItem>
      <Button
        type="primary"
        :disabled="busy || !file || invalidFile"
        :loading="busy"
        @click="emit('preview')"
      >
        上传并预览
      </Button>
    </Form>
  </Card>
</template>
