import { useCallback, useEffect, useMemo, useState } from "react";
import { decideSellerRequest, fetchSellerRequests, type SellerRequest } from "../api/sellerRequests";
import SearchInput from "../components/SearchInput";

type UiStatus = "PENDING" | "ACTIVE" | "REJECTED";
type Decision = "APPROVE" | "REJECT";

function getApiMessage(err: unknown, fallback: string) {
  const e = err as { response?: { data?: { message?: string } } };
  return e?.response?.data?.message ?? fallback;
}

function pill(status: string) {
  const s = (status || "").toUpperCase();
  if (s === "ACTIVE") return "bg-green-100 text-green-700";
  if (s === "REJECTED") return "bg-red-100 text-red-700";
  return "bg-slate-100 text-slate-600"; // PENDING ou autre
}

export default function SellerRequestsPage() {
  const [status, setStatus] = useState<UiStatus>("PENDING");
  const [q, setQ] = useState("");
  const [items, setItems] = useState<SellerRequest[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const size = 20;

  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const pages = useMemo(() => Math.max(1, Math.ceil(total / size)), [total, size]);

  const load = useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      const r = await fetchSellerRequests({ status, q: q.trim(), page, size });
      setItems(r.items);
      setTotal(r.total);
    } catch (e) {
      setErr(getApiMessage(e, "Failed to load seller requests"));
    } finally {
      setLoading(false);
    }
  }, [status, q, page, size]);

  useEffect(() => {
    load();
  }, [load]);

  async function resetAndSearch() {
  setPage(1);
  await load();
}

  const action = useCallback(
    async (sellerId: string, decision: Decision) => {
      const ok = window.confirm(decision === "APPROVE" ? "Valider ce vendeur ?" : "Refuser ce vendeur ?");
      if (!ok) return;

      try {
        await decideSellerRequest(sellerId, decision);
        await load();
      } catch (e) {
        window.alert(getApiMessage(e, "Action failed"));
      }
    },
    [load]
  );

  return (
    <div className="p-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold text-slate-800">Demandes Vendeurs</h1>

        <div className="flex items-center gap-3">
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as UiStatus);
              setPage(1);
            }}
            className="bg-white border rounded-xl px-3 py-2 text-sm"
          >
            <option value="PENDING">En attente</option>
            <option value="ACTIVE">Validés</option>
            <option value="REJECTED">Refusés</option>
          </select>
<SearchInput
  value={q}
  onChange={setQ}
  onSearch={resetAndSearch}
  placeholder="Recherche (nom, email, boutique)"
  widthClassName="w-[420px]"
/>
         
             
  
        </div>
      </div>


      {err && <div className="mt-4 text-red-600 text-sm">{err}</div>}
      {loading && <div className="mt-4 text-slate-500">Chargement...</div>}

      <div className="mt-6 bg-white border rounded-2xl overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-[#e9c7ba]">
            <tr>
              <th className="p-4 font-semibold">Utilisateur</th>
              <th className="p-4 font-semibold">Boutique</th>
              <th className="p-4 font-semibold">Catégorie</th>
              <th className="p-4 font-semibold">Business</th>
              <th className="p-4 font-semibold">Public</th>
              <th className="p-4 font-semibold">Gamme</th>
              <th className="p-4 font-semibold">Registre</th>
              <th className="p-4 font-semibold">Statut</th>
              <th className="p-4 font-semibold text-right">Action</th>
            </tr>
          </thead>

          <tbody>
            {items.map((x) => {
              const st = String(x.status ?? "").toUpperCase();
              const isPending = st === "PENDING";

              return (
                <tr key={x.seller_id} className="border-t">
                  <td className="p-4">
                    <div className="font-medium">{x.full_name}</div>
                    <div className="text-sm text-slate-500">{x.email}</div>
                  </td>
                  <td className="p-4">{x.shop_name}</td>
                  <td className="p-4">{x.category_name ?? "-"}</td>
                  <td className="p-4">{x.business_type ?? "-"}</td>
                  <td className="p-4">{x.target_audience ?? "-"}</td>
                  <td className="p-4">{x.market_level ?? "-"}</td>
                  <td className="p-4">{x.commercial_register ?? "-"}</td>
                  <td className="p-4">
                    <span className={"inline-flex rounded-full px-3 py-1 text-sm " + pill(st)}>{st}</span>
                  </td>
                  <td className="p-4">
                    <div className="flex justify-end gap-2">
                      <button
                        disabled={!isPending}
                        onClick={() => action(x.seller_id, "APPROVE")}
                        className="px-3 py-2 rounded-xl bg-[#e9c7ba] hover:bg-[#dfb8a9] text-sm disabled:opacity-40"
                      >
                        Valider
                      </button>
                      <button
                        disabled={!isPending}
                        onClick={() => action(x.seller_id, "REJECT")}
                        className="px-3 py-2 rounded-xl bg-white border text-sm hover:bg-slate-50 disabled:opacity-40"
                      >
                        Refuser
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}

            {!loading && items.length === 0 && (
              <tr>
                <td colSpan={9} className="p-6 text-slate-500">
                  Aucune demande
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {/* Pagination */}
        <div className="flex items-center justify-end gap-2 px-5 py-4 text-sm text-slate-600">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1 rounded-lg border bg-white hover:bg-slate-50 disabled:opacity-40"
            disabled={page <= 1}
          >
            ‹
          </button>

          <span>
            Page <b>{page}</b> / {pages}
          </span>

          <button
            onClick={() => setPage((p) => Math.min(pages, p + 1))}
            className="px-3 py-1 rounded-lg border bg-white hover:bg-slate-50 disabled:opacity-40"
            disabled={page >= pages}
          >
            ›
          </button>
        </div>
      </div>
    </div>
  );
}