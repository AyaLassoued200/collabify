import { useCallback, useEffect, useMemo, useState } from "react";
import api from "../api/http";
import SearchInput from "../components/SearchInput";

type UserRole = "ADMIN" | "SELLER" | "CLIENT" | "INFLUENCER";
type UserStatus = "ACTIVE" | "PENDING" | "REJECTED" | "SUSPENDED";

type UserRow = {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  avatar_url?: string | null;
  created_at: string;
};

type UsersResponse = {
  page: number;
  size: number;
  total: number;
  items: UserRow[];
};

function getApiMessage(err: unknown, fallback: string) {
  const e = err as { response?: { data?: { message?: string } } };
  return e?.response?.data?.message ?? fallback;
}

export default function UsersPage() {
  const [items, setItems] = useState<UserRow[]>([]);
  const [role, setRole] = useState<UserRole | "">("");
  const [status, setStatus] = useState<UserStatus | "">("");
  const [q, setQ] = useState("");

  const [page, setPage] = useState(1);
  const size = 20;

  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const totalPages = useMemo(() => Math.max(1, Math.ceil(total / size)), [total, size]);

  const buildQuery = useCallback(() => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("size", String(size));
    if (role) params.set("role", role);
    if (status) params.set("status", status);
    if (q.trim()) params.set("q", q.trim());
    return params.toString();
  }, [page, size, role, status, q]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = buildQuery();
      const { data } = await api.get<UsersResponse>(`/admin/users?${qs}`);
      setItems(data.items);
      setTotal(data.total);
    } catch (e) {
      setError(getApiMessage(e, "Failed to load users"));
    } finally {
      setLoading(false);
    }
  }, [buildQuery]);

  useEffect(() => {
    load();
  }, [load]);

  const onSearch = useCallback(() => {
    setPage(1);
    // comme setPage est async, on relance load après le render
    setTimeout(() => load(), 0);
  }, [load]);

  const onDelete = useCallback(
    async (id: string) => {
      const ok = window.confirm("Supprimer cet utilisateur ?");
      if (!ok) return;

      try {
        await api.delete(`/admin/users/${id}`);
        await load();
      } catch (e) {
        window.alert(getApiMessage(e, "Delete failed"));
      }
    },
    [load]
  );

  function pillClass(s: UserStatus) {
    if (s === "ACTIVE") return "bg-green-100 text-green-700";
    if (s === "PENDING") return "bg-slate-100 text-slate-600";
    if (s === "REJECTED") return "bg-red-100 text-red-700";
    return "bg-orange-100 text-orange-700"; // SUSPENDED
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-800">Utilisateurs</h1>

        <div className="flex items-center gap-3">
  <SearchInput
  value={q}
  onChange={setQ}
  onSearch={onSearch}
  placeholder="Rechercher nom/email..."
  widthClassName="w-[360px]"
/>

  <button
    onClick={onSearch}
    className="px-5 py-2 rounded-2xl bg-[#ead0c3] hover:bg-[#e3c2b3] 
               text-slate-800 text-sm font-medium transition shadow-sm"
  >
    Rechercher
  </button>
</div>
      </div>

      {/* Filters */}
      <div className="mt-4 flex flex-wrap gap-3">
        <select
          value={role}
          onChange={(e) => {
            setRole(e.target.value as UserRole | "");
            setPage(1);
          }}
          className="bg-white border rounded-xl px-3 py-2 text-sm"
        >
          <option value="">Tous rôles</option>
          <option value="ADMIN">Admins</option>
          <option value="SELLER">Vendeurs</option>
          <option value="INFLUENCER">Influenceurs</option>
          <option value="CLIENT">Clients</option>
        </select>

        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as UserStatus | "");
            setPage(1);
          }}
          className="bg-white border rounded-xl px-3 py-2 text-sm"
        >
          <option value="">Tous statuts</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="PENDING">PENDING</option>
          <option value="REJECTED">REJECTED</option>
          <option value="SUSPENDED">SUSPENDED</option>
        </select>

        <div className="text-sm text-slate-500 flex items-center">
          Total: <span className="ml-1 font-semibold text-slate-700">{total}</span>
        </div>
      </div>

      {error && <div className="mt-4 text-red-600 text-sm">{error}</div>}
      {loading && <div className="mt-4 text-slate-500">Chargement...</div>}

      {/* Table */}
      <div className="mt-6 bg-white border rounded-2xl overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-[#e9c7ba]">
            <tr>
              <th className="p-4 font-semibold">Utilisateur</th>
              <th className="p-4 font-semibold">Rôle</th>
              <th className="p-4 font-semibold">Statut</th>
              <th className="p-4 font-semibold">Créé</th>
              <th className="p-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((u) => (
              <tr key={u.id} className="border-t">
                <td className="p-4">
                  <div className="font-medium">{u.full_name}</div>
                  <div className="text-sm text-slate-500">{u.email}</div>
                </td>
                <td className="p-4">{u.role}</td>
                <td className="p-4">
                  <span className={"inline-flex rounded-full px-3 py-1 text-sm " + pillClass(u.status)}>
                    {u.status}
                  </span>
                </td>
                <td className="p-4 text-slate-600 text-sm">{new Date(u.created_at).toLocaleString()}</td>
                <td className="p-4">
                  <div className="flex justify-end">
                    <button
                      onClick={() => onDelete(u.id)}
                      className="px-3 py-2 rounded-xl bg-red-100 text-red-700 hover:bg-red-200 text-sm"
                    >
                      Supprimer
                    </button>
                  </div>
                </td>
              </tr>
            ))}

            {!loading && items.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-slate-500">
                  Aucun utilisateur trouvé
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {/* Pagination */}
        <div className="flex items-center justify-between px-5 py-4 text-sm text-slate-600">
          <div>
            Page <span className="font-semibold">{page}</span> / {totalPages}
          </div>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-2 rounded-xl border bg-white disabled:opacity-40"
            >
              ‹
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-2 rounded-xl border bg-white disabled:opacity-40"
            >
              ›
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}