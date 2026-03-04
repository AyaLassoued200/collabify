import api from "./http";

export type ComplaintStatus = "OPEN" | "RECEIVED" | "CLOSED";
export type UserRole = "ADMIN" | "SELLER" | "CLIENT" | "INFLUENCER";

export type ComplaintRow = {
  id: string;
  user_id: string;
  subject: string;
  message: string;
  status: ComplaintStatus;
  created_at: string;
  updated_at: string;

  full_name: string;
  email: string;
  role: UserRole;

  avatar_url?: string | null;
  shop_name?: string | null;
  shop_logo_url?: string | null;
};

export type ComplaintsResponse = {
  page: number;
  size: number;
  total: number;
  items: ComplaintRow[];
};

export type ComplaintUserOption = {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  complaints_count: number;
  last_complaint_at: string;
};

export async function fetchComplaintUsers(q?: string) {
  const qs = new URLSearchParams();
  if (q?.trim()) qs.set("q", q.trim());
  const { data } = await api.get<ComplaintUserOption[]>(`/admin/complaints/users?${qs.toString()}`);
  return data;
}

export async function fetchComplaints(params: {
  page: number;
  size: number;
  status?: string;
  role?: string;
  userId?: string;
  q?: string;
}) {
  const qs = new URLSearchParams();
  qs.set("page", String(params.page));
  qs.set("size", String(params.size));
  if (params.status) qs.set("status", params.status);
  if (params.role) qs.set("role", params.role);
  if (params.userId) qs.set("userId", params.userId);
  if (params.q?.trim()) qs.set("q", params.q.trim());

  const { data } = await api.get<ComplaintsResponse>(`/admin/complaints?${qs.toString()}`);
  return data;
}

export async function markComplaintReceived(id: string) {
  await api.post(`/admin/complaints/${id}/received`);
}

export async function closeComplaint(id: string) {
  await api.post(`/admin/complaints/${id}/close`);
}