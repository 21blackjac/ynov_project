import { apiClient } from './client';

export interface DashboardStats {
  totalOrders: number;
  totalRevenue: number;
  totalUsers: number;
  totalProducts: number;
  revenueByDay: { date: string; revenue: number }[];
  ordersByStatus: Record<string, number>;
}

export function getDashboardStats() {
  return apiClient.get<DashboardStats>('/admin/stats');
}
