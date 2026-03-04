import { useCallback, useEffect, useMemo, useState } from "react";
import {
  closeComplaint,
  fetchComplaints,
  markComplaintReceived,
  fetchComplaintUsers,
  type ComplaintRow,
  type ComplaintStatus,
  type UserRole,
  type ComplaintUserOption,
} from "../api/complaints";
import SearchInput from "../components/SearchInput";
import { UserCircle2, Store } from "lucide-react";


function pill(status: ComplaintStatus) {
  if (status === "RECEIVED") return "bg-green-100 text-green-700";
  if (status === "CLOSED") return "bg-slate-200 text-slate-700";
  return "bg-orange-100 text-orange-700"; // OPEN
}

function rolePill(role: UserRole) {
  if (role === "ADMIN") return "bg-purple-100 text-purple-700";
  if (role === "SELLER") return "bg-blue-100 text-blue-700";
  if (role === "INFLUENCER") return "bg-pink-100 text-pink-700";
  return "bg-slate-100 text-slate-700"; // CLIENT
}

function getApiMessage(err: unknown, fallback: string) {
  const e = err as { response?: { data?: { message?: string } } };
  return e?.response?.data?.message ?? fallback;
}

export default function ComplaintsPage() {
  const [status, setStatus] = useState<ComplaintStatus | "">("OPEN");
  const [role, setRole] = useState<UserRole | "">("");
  const [userId, setUserId] = useState("");
  const [q, setQ] = useState("");

  const [userOptions, setUserOptions] = useState<ComplaintUserOption[]>([]);
  const [userSearch, setUserSearch] = useState(""); // recherche dans la liste users
  const [userLoading, setUserLoading] = useState(false);

  const [items, setItems] = useState<ComplaintRow[]>([]);
  const [total, setTotal] = useState(0);

  const [page, setPage] = useState(1);
  const size = 12;

  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const pages = useMemo(() => Math.max(1, Math.ceil(total / size)), [total]);

  const load = useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      const data = await fetchComplaints({
        page,
        size,
        status: status || undefined,
        role: role || undefined,
        userId: userId || undefined,
        q: q || undefined,
      });
      setItems(data.items);
      setTotal(data.total);
    } catch (e) {
      setErr(getApiMessage(e, "Failed to load complaints"));
    } finally {
      setLoading(false);
    }
  }, [page, status, role, userId, q]);
  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
  let mounted = true;

  async function loadUsers() {
    setUserLoading(true);
    try {
      const list = await fetchComplaintUsers(userSearch);
      if (mounted) setUserOptions(list);
    } finally {
      if (mounted) setUserLoading(false);
    }
  }

  loadUsers();
  return () => {
    mounted = false;
  };
}, [userSearch]);

  async function onReceived(id: string) {
    try {
      await markComplaintReceived(id);
      await load();
    } catch (e) {
      alert(getApiMessage(e, "Action failed"));
    }
  }

  async function onClose(id: string) {
    try {
      await closeComplaint(id);
      await load();
    } catch (e) {
      alert(getApiMessage(e, "Action failed"));
    }
  }

  function resetAndSearch() {
    setPage(1);
    setTimeout(() => load(), 0);
  }  

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-start justify-between gap-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">Réclamations</h1>
          <p className="text-sm text-slate-500 mt-1">
            Consulte les messages envoyés par les utilisateurs, filtre et marque comme reçus.
          </p>
        </div>

        {/* Search box */}
        <div
  className="flex items-center bg-white border border-[#f0e3dc] rounded-2xl 
             shadow-sm overflow-hidden w-[420px]
             focus-within:ring-2 focus-within:ring-[#ead0c3] transition"
>
  {/* Icon */}
  <SearchInput
  value={q}
  onChange={setQ}
  onSearch={resetAndSearch}
  placeholder="Rechercher (nom, email, sujet, message)"
  widthClassName="w-[420px]"
/>
</div>
      </div>

      {/* Filters */}
      <div className="mt-6 bg-white border rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as ComplaintStatus | "");
              setPage(1);
            }}
            className="bg-white border rounded-xl px-3 py-2 text-sm"
          >
            <option value="">Tous statuts</option>
            <option value="OPEN">Ouvert</option>
            <option value="RECEIVED">Reçu</option>
            <option value="CLOSED">Clôturé</option>
          </select>

          <select
            value={role}
            onChange={(e) => {
              setRole(e.target.value as UserRole | "");
              setPage(1);
            }}
            className="bg-white border rounded-xl px-3 py-2 text-sm"
          >
            <option value="">Tous rôles</option>
            <option value="CLIENT">Client</option>
            <option value="SELLER">Vendeur</option>
            <option value="INFLUENCER">Influenceur</option>
            <option value="ADMIN">Admin</option>
          </select>

          <div className="flex items-center gap-2">
  

  <select
    value={userId}
    onChange={(e) => {
      setUserId(e.target.value);
      setPage(1);
    }}
    className="bg-white border rounded-xl px-3 py-2 text-sm w-[380px]"
  >
    <option value="">{userLoading ? "Chargement..." : "Tous les utilisateurs"}</option>

    {userOptions.map((u) => (
      <option key={u.id} value={u.id}>
        {u.full_name} — {u.email} — {u.role} ({u.complaints_count})
      </option>
    ))}
  </select>
  <button
  onClick={() => {
    setStatus("OPEN");
    setRole("");
    setUserId("");
    setQ("");
    setUserSearch("");
    setPage(1);
  }}
  className="text-sm px-3 py-2 rounded-xl bg-[#e9c7ba] hover:bg-[#dfb8a9]"
>
  Réinitialiser
</button>
</div>


          <div className="ml-auto text-sm text-slate-500">
            Total: <span className="font-semibold text-slate-700">{total}</span>
          </div>
        </div>
      </div>

      {err && <div className="mt-4 text-red-600 text-sm">{err}</div>}
      {loading && <div className="mt-4 text-slate-500">Chargement...</div>}

      {/* Cards */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-4">
  {items.map((c) => {
    const expanded = openId === c.id;

    return (
      <div key={c.id} className="bg-white border rounded-2xl p-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <div className="text-base font-semibold text-slate-800 truncate">
                {c.subject}
              </div>

              {/* petites puces au lieu d’un bloc lourd */}
              <span className={"inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium " + pill(c.status)}>
                {c.status}
              </span>
              <span className={"inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium " + rolePill(c.role)}>
                {c.role}
              </span>
            </div>

            <div className="mt-1 text-xs text-slate-500">
              {new Date(c.created_at).toLocaleString()}
            </div>
          </div>

          {/* Actions (compact) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              disabled={c.status !== "OPEN"}
              onClick={() => onReceived(c.id)}
              className="px-3 py-2 rounded-xl bg-[#e9c7ba] hover:bg-[#dfb8a9] text-xs disabled:opacity-40"
              title="Marquer comme reçue"
            >
              Reçue
            </button>

            <button
              disabled={c.status === "CLOSED"}
              onClick={() => onClose(c.id)}
              className="px-3 py-2 rounded-xl bg-white border text-xs hover:bg-slate-50 disabled:opacity-40"
              title="Clôturer"
            >
              Clôturer
            </button>
          </div>
        </div>

        {/* User (ligne légère) */}
        <div className="mt-3 flex items-center justify-between gap-3">
  <div className="flex items-center gap-3 min-w-0">
    <div className="h-10 w-10 rounded-full overflow-hidden bg-[#f6f3f2] border flex items-center justify-center shrink-0">
      {c.role === "SELLER" ? (
        c.shop_logo_url ? (
          <img
            src={c.shop_logo_url}
            alt={c.shop_name ?? "Boutique"}
            className="h-full w-full object-cover"
          />
        ) : (
          <Store className="h-5 w-5 text-[#a07d6c]" />
        )
      ) : c.avatar_url ? (
        <img
          src={c.avatar_url}
          alt={c.full_name}
          className="h-full w-full object-cover"
        />
      ) : (
        <UserCircle2 className="h-6 w-6 text-[#a07d6c]" />
      )}
    </div>

    <div className="min-w-0">
      <div className="text-sm text-slate-700 truncate">
        <span className="font-semibold">{c.full_name}</span>
        <span className="text-slate-500"> • {c.email}</span>
      </div>

      {c.role === "SELLER" && (
        <div className="text-xs text-slate-500 truncate">
          Boutique: <span className="font-medium text-slate-700">{c.shop_name ?? "-"}</span>
        </div>
      )}
    </div>
  </div>

  <button
    onClick={() => setOpenId(expanded ? null : c.id)}
    className="text-xs text-[#a07d6c] hover:underline shrink-0"
  >
    {expanded ? "Réduire" : "Voir plus"}
  </button>
</div>

        {/* Message (preview + expand) */}
        <div className="mt-3 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
          <div className={expanded ? "" : "line-clamp-3"}>
            {c.message}
          </div>
        </div>
      </div>
    );
  })}

  {!loading && items.length === 0 && (
    <div className="bg-white border rounded-2xl p-8 text-slate-500">
      Aucune réclamation pour ces filtres.
    </div>
  )}
</div>

      {/* Pagination */}
      <div className="mt-6 flex items-center justify-end gap-2 text-sm text-slate-600">
        <button
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          className="px-3 py-2 rounded-xl border bg-white hover:bg-slate-50 disabled:opacity-40"
          disabled={page <= 1}
        >
          ‹
        </button>
        <span>
          Page <b>{page}</b> / {pages}
        </span>
        <button
          onClick={() => setPage((p) => Math.min(pages, p + 1))}
          className="px-3 py-2 rounded-xl border bg-white hover:bg-slate-50 disabled:opacity-40"
          disabled={page >= pages}
        >
          ›
        </button>
      </div>
    </div>
  );
}