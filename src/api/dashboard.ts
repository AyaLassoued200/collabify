import api from "./http";

export type Summary = {
  totalUsers: number;
  pendingSellers: number;
  pendingInfluencers: number;
  totalSalesCents: number;
  totalCommissionsCents: number;
};

export type SalesByCategory = { category: string; totalCents: number };
export type RecentActivity = { user: string; action: string; date: string; status: string };

export async function fetchSummary(from: string, to: string): Promise<Summary> {
  const { data } = await api.get(`/admin/dashboard/summary?from=${from}&to=${to}`);
  return data;
}

export async function fetchUserActivity(from: string, to: string) {
  const { data } = await api.get(`/admin/dashboard/user-activity?from=${from}&to=${to}`);
  return data; // [{week, count}]
}

export async function fetchSalesByCategory(from: string, to: string) {
  const { data } = await api.get(`/admin/dashboard/sales-by-category?from=${from}&to=${to}`);
  return data; // [{category,totalCents}]
}

export async function fetchRecentActivities(from: string, to: string) {
  const { data } = await api.get(`/admin/dashboard/recent-activities?from=${from}&to=${to}`);
  return data;
}