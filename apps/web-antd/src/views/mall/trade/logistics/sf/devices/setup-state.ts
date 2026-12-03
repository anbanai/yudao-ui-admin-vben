import type { MallSfLogisticsApi } from '#/api/mall/trade/logistics/sf';

type DeviceConnectionState = 'offline' | 'online' | 'unconnected';

type SetupDevice = {
  defaultFlag?: boolean;
  id?: number;
  lastPollTime?: number | string;
  pending?: boolean;
  status: number;
};

export function getDeviceConnectionState(
  device: Pick<MallSfLogisticsApi.Device, 'lastPollTime'>,
  now = Date.now(),
): DeviceConnectionState {
  if (!device.lastPollTime) return 'unconnected';
  const lastPollTime = new Date(device.lastPollTime).getTime();
  if (Number.isNaN(lastPollTime)) return 'offline';
  return now - lastPollTime <= 60_000 && now >= lastPollTime
    ? 'online'
    : 'offline';
}

export type DeviceSetupState = {
  description: string;
  key: 'not-configured' | 'ready' | 'waiting-connection';
  title: string;
  type: 'info' | 'success' | 'warning';
};

export function getDeviceSetupState(devices: SetupDevice[]): DeviceSetupState {
  const enabled = devices.filter(
    (device) =>
      device.status === 0 && (device.pending || !!device.lastPollTime),
  );
  if (enabled.length === 0) {
    return {
      description: '下载配置文件并在工作站导入 PrintBridge。',
      key: 'not-configured',
      title: '尚未配置打印工作站',
      type: 'info',
    };
  }
  if (enabled.every((device) => device.pending)) {
    return {
      description: '导入配置后保持 PrintBridge 运行，设备会自动连接。',
      key: 'waiting-connection',
      title: '等待工作站首次连接',
      type: 'warning',
    };
  }
  return {
    description: '打印任务将使用 PrintBridge 当前配置的默认打印机。',
    key: 'ready',
    title: '打印工作站已就绪',
    type: 'success',
  };
}

export function isReadyPrintDevice(device: SetupDevice) {
  return device.status === 0 && !device.pending;
}

export function selectReadyPrintDeviceId(
  devices: SetupDevice[],
  currentId?: number,
) {
  const readyDevices = devices.filter(
    (device) => device.id !== undefined && isReadyPrintDevice(device),
  );
  if (readyDevices.some((device) => device.id === currentId)) return currentId;
  return (
    readyDevices.find((device) => device.defaultFlag)?.id ?? readyDevices[0]?.id
  );
}

export function isEnrollmentExpired(
  device: { enrollmentExpiresTime?: string; pending?: boolean },
  now = Date.now(),
) {
  return (
    device.pending === true &&
    !!device.enrollmentExpiresTime &&
    new Date(device.enrollmentExpiresTime).getTime() <= now
  );
}
