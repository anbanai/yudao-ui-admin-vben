import type { IotDeviceApi } from '#/api/iot/device/device';

/** 返回设备在管理界面统一显示的名称。 */
export function getIotDeviceDisplayName(
  device: Partial<Pick<IotDeviceApi.Device, 'deviceName'>> &
    Pick<IotDeviceApi.Device, 'nickname'>,
): string {
  return device.nickname?.trim() || device.deviceName || '';
}
