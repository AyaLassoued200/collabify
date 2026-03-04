import api from "./http";

export async function getKpis(from: string, to: string) {
  const { data } = await api.get("/admin/stats/kpis", { params: { from, to } });
  return data;
}

export async function getRecentActivities(limit = 10) {
  const { data } = await api.get("/admin/activities/recent", { params: { limit } });
  return data;
}

export async function createAdmin(fullName: string, email: string, password: string) {
  const { data } = await api.post("/admin/admins", { fullName, email, password });
  return data;
}

export async function listAdmins() {
  const { data } = await api.get("/admin/admins");
  return data as Array<{
    id: string;
    full_name: string;
    email: string;
    status: string;
    created_at: string;
    updated_at: string;
  }>;
}