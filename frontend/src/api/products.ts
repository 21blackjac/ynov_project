import { apiClient } from './client';

export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  image_url?: string | null;
  stock: number;
  created_at?: string;
  updated_at?: string;
}

export interface ProductListResponse {
  items: Product[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ProductPayload {
  name: string;
  description: string;
  price: number | string;
  image_url?: string;
  stock: number | string;
}

export interface ProductResponse {
  product: Product;
}

export interface ListProductsParams {
  page?: number;
  pageSize?: number;
  search?: string;
}

export function listProducts(params: ListProductsParams = {}) {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 50;
  const search = params.search?.trim() ?? '';

  const query = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });

  if (search) {
    query.set('search', search);
  }

  return apiClient.get<ProductListResponse>(`/products?${query.toString()}`);
}

export function getProduct(id: number) {
  return apiClient.get<ProductResponse>(`/products/${id}`);
}

export function createProduct(payload: ProductPayload) {
  return apiClient.post<{ product: Product }>('/products', payload);
}

export function updateProduct(id: number, payload: ProductPayload) {
  return apiClient.put<{ product: Product }>(`/products/${id}`, payload);
}

export function deleteProduct(id: number) {
  return apiClient.delete<void>(`/products/${id}`);
}

