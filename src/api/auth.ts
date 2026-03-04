import api, { setTokens} from "./http";

export async function login(email: string, password: string) {
  const { data } = await api.post("/auth/login", { email, password });
  setTokens(data.accessToken, data.refreshToken);
  return data;
}

export async function me() {
  const { data } = await api.get("/auth/me");
  return data;
}

export async function logout() {
  const refreshToken = localStorage.getItem("refreshToken");

  try {
    if (refreshToken) {
      await api.post("/auth/logout", { refreshToken });
    }
  } catch {
    // volontairement silencieux
  }

  localStorage.removeItem("accessToken");
  localStorage.removeItem("refreshToken");
}
export type Me = {
  id: string;
  email: string;
  role: "ADMIN" | "SELLER" | "CLIENT" | "INFLUENCER";
  status: "ACTIVE" | "PENDING" | "REJECTED" | "SUSPENDED";
  full_name: string;
  avatar_url?: string | null;
};

export async function fetchMe() {
  const { data } = await api.get("/auth/me");
  return data as Me;
}