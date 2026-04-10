import type { MessageKey } from '../locales/messages';

const ORDER_STATUS_KEYS: Partial<Record<string, MessageKey>> = {
  paid: 'admin.orderStatus.paid',
  pending: 'admin.orderStatus.pending',
  shipped: 'admin.orderStatus.shipped',
  delivered: 'admin.orderStatus.delivered',
  cancelled: 'admin.orderStatus.cancelled',
  canceled: 'admin.orderStatus.cancelled',
  processing: 'admin.orderStatus.processing',
  unpaid: 'admin.orderStatus.unpaid',
  cart_unpaid: 'admin.orderStatus.cartUnpaid',
};

export function formatOrderStatusLabel(
  status: string,
  t: (key: MessageKey) => string,
): string {
  const key = ORDER_STATUS_KEYS[status];
  return key ? t(key) : status;
}
