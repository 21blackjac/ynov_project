import { apiClient } from './client';

export interface OrderSummary {
  id: number;
  total_amount: number;
  status: string;
  created_at: string;
  customer_name: string;
  customer_email: string;
}

export interface OrderSummaryResponse {
  items: OrderSummary[];
  total: number;
  page: number;
  pageSize: number;
}

export interface OrderItemDetail {
  id: number;
  product_id: number;
  name: string;
  quantity: number;
  unit_price: number;
}

export interface OrderDetail {
  id: number;
  total_amount: number;
  status: string;
  created_at: string;
  customer_name: string;
  customer_email: string;
  customer_address: string;
}

export interface OrderDetailResponse {
  order: OrderDetail;
  items: OrderItemDetail[];
}

export function listOrders(page = 1, pageSize = 20) {
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  return apiClient.get<OrderSummaryResponse>(`/orders?${params.toString()}`);
}

export function getOrder(id: number) {
  return apiClient.get<OrderDetailResponse>(`/orders/${id}`);
}

