import { apiClient } from './client';

export interface CheckoutItem {
  productId: number;
  quantity: number;
}

export interface CheckoutPayload {
  name: string;
  email: string;
  address: string;
  items: CheckoutItem[];
  /** Consentement au traitement des données pour la commande (RGPD / Loi 09-08). */
  processingConsent: boolean;
  /** Required when the account has MFA enabled. */
  mfaCode?: string;
}

export interface CheckoutOrderItem {
  product_id: number;
  name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface CheckoutOrder {
  id: number;
  total_amount: number;
  status: string;
  items: CheckoutOrderItem[];
}

export interface CheckoutResponse {
  order: CheckoutOrder;
}

export function submitCheckout(payload: CheckoutPayload) {
  return apiClient.post<CheckoutResponse>('/checkout', payload);
}

