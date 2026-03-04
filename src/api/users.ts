import api from "./http";

export type Role = "ADMIN" | "SELLER" | "CLIENT" | "INFLUENCER";
export type Status = "ACTIVE" | "PENDING" | "REJECTED" | "SUSPENDED";

export type UserRow = {
  id: string;
  full_name: string;
  email: string;
  role: Role;
  status: Status;
  created_at: string;
  updated_at: string;
};

export async function fetchUsers(params: {
  page?: number;
  limit?: number;
  role?: Role;
  status?: Status;
  q?: string;
}) {
  const { data } = await api.get("/admin/users", { params });
  return data as { page: number; limit: number; total: number; items: UserRow[] };
}

export async function createUser(payload: {
  fullName: string;
  email: string;
  password: string;
  role: Role;
}) {
  const { data } = await api.post("/admin/users", payload);
  return data;
}

export async function updateUserStatus(userId: string, status: Exclude<Status, "PENDING">) {
  const { data } = await api.patch(`/admin/users/${userId}/status`, { status });
  return data;
}

export type CountsByStatus = Record<Status, number>;
export type UserCountsResponse = Record<Role, CountsByStatus> & { TOTAL: number };

export async function fetchUserCounts() {
  const { data } = await api.get("/admin/stats/user-counts");
  return data as UserCountsResponse;
}