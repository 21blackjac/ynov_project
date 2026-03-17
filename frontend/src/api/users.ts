import { apiClient } from './client';

export interface User {
  id: number;
  email: string;
  name: string;
  is_admin: boolean;
  created_at?: string;
}

export interface UserListResponse {
  items: User[];
  total: number;
  page: number;
  pageSize: number;
}

export interface UserResponse {
  user: User;
}

export interface CreateUserPayload {
  email: string;
  password: string;
  name: string;
  is_admin?: boolean;
}

export interface UpdateUserPayload {
  name?: string;
  email?: string;
  is_admin?: boolean;
  newPassword?: string;
}

export interface ListUsersParams {
  page?: number;
  pageSize?: number;
  search?: string;
}

export function listUsers(params: ListUsersParams = {}) {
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

  return apiClient.get<UserListResponse>(`/users?${query.toString()}`);
}

export function getUser(id: number) {
  return apiClient.get<UserResponse>(`/users/${id}`);
}

export interface PurchasedProduct {
  product_id: number;
  product_name: string;
  total_quantity: number;
  last_ordered_at: string | null;
}

export interface UserPurchasedProductsResponse {
  purchasedProducts: PurchasedProduct[];
}

export function getUserPurchasedProducts(userId: number) {
  return apiClient.get<UserPurchasedProductsResponse>(
    `/users/${userId}/purchased-products`
  );
}

export function createUser(payload: CreateUserPayload) {
  return apiClient.post<{ user: User }>('/users', payload);
}

export function updateUser(id: number, payload: UpdateUserPayload) {
  return apiClient.put<{ user: User }>(`/users/${id}`, payload);
}

export function deleteUser(id: number) {
  return apiClient.delete<void>(`/users/${id}`);
}
