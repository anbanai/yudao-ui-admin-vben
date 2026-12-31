import { z } from '#/adapter/form';

export function logisticsNoRule() {
  return z
    .string()
    .min(1, '请输入物流单号')
    .max(64, '物流单号不能超过 64 个字符')
    .regex(/^[A-Za-z0-9-]+$/, '物流单号只能包含英文字母、数字和连字符');
}
