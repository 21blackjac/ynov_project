import { apiClient } from './client';

export type CartSyncItem = { productId: number; quantity: number };

/** Persists cart server-side so admins can see "unpaid" (abandoned) carts. */
export function syncCartToServer(items: CartSyncItem[]) {
  return apiClient.put<{ ok: boolean }>('/cart/sync', { items });
}
