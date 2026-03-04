import axios from "axios";

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL });

let accessToken = localStorage.getItem("accessToken");
let refreshToken = localStorage.getItem("refreshToken");

export function setTokens(a: string, r: string) {
  accessToken = a;
  refreshToken = r;
  localStorage.setItem("accessToken", a);
  localStorage.setItem("refreshToken", r);
}

export function clearTokens() {
  accessToken = null;
  refreshToken = null;
  localStorage.removeItem("accessToken");
  localStorage.removeItem("refreshToken");
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    if (err.response?.status !== 401 || !refreshToken) throw err;

    const r = await axios.post(`${import.meta.env.VITE_API_URL}/auth/refresh`, { refreshToken });
    setTokens(r.data.accessToken, r.data.refreshToken);

    err.config.headers.Authorization = `Bearer ${r.data.accessToken}`;
    return api.request(err.config);
  }
);

export default api;