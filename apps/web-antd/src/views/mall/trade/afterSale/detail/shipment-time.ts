import dayjs from 'dayjs';

export function formatShipmentTime(value?: null | number | string) {
  if (!value) return '-';
  const time = dayjs(/^\d{13}$/.test(String(value)) ? Number(value) : value);
  return time.isValid() ? time.format('YYYY-MM-DD HH:mm') : '-';
}
