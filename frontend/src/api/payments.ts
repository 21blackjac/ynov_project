import { apiClient } from './client';

export interface PaymentIntentPayloadItem {
  productId: number;
  quantity: number;
}

export interface PaymentIntentPayload {
  items: PaymentIntentPayloadItem[];
}

export interface PaymentIntentResponse {
  clientSecret: string;
}

export function createPaymentIntent(payload: PaymentIntentPayload) {
  return apiClient.post<PaymentIntentResponse>('/payments/create-intent', payload);
}

