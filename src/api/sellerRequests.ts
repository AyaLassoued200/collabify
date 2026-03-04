import api from "./http";

export type SellerRequest = {
  seller_id: string;
  full_name: string;
  email: string;
  status: string;
  created_at: string;

  shop_name: string;
  category_name: string | null;
  business_type: string | null;
  target_audience: string | null;
  market_level: string | null;
  commercial_register: string | null;
};

export async function fetchSellerRequests(params: {
  status?: string;
  q?: string;
  page?: number;
  size?: number;
}) {
  const sp = new URLSearchParams();
  if (params.status) sp.set("status", params.status);
  if (params.q) sp.set("q", params.q);
  sp.set("page", String(params.page ?? 1));
  sp.set("size", String(params.size ?? 20));

  const { data } = await api.get(`/admin/seller-requests?${sp.toString()}`);
  return data as { page: number; size: number; total: number; items: SellerRequest[] };
}

export async function decideSellerRequest(sellerId: string, decision: "APPROVE" | "REJECT", note?: string) {
  const { data } = await api.post(`/admin/seller-requests/${sellerId}/decision`, { decision, note });
  return data;
}