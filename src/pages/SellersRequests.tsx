import { useEffect, useState } from "react";
import api from "../api/http";

type SellerRequest = {
  id: string;
  full_name: string;
  email: string;
  status: string;
  created_at: string;

  shop_name: string;
  business_type: string | null;
  target_audience: string;
  market_level: string;
  commercial_register: string | null;
  category_name: string | null;
};

export default function SellersRequests() {
  const [items, setItems] = useState<SellerRequest[]>([]);
  const [status, setStatus] = useState<"PENDING" | "ACTIVE" | "REJECTED">("PENDING");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get(`/admin/sellers/requests?status=${status}`);
      setItems(data);
    } catch (e: any) {
      setError(e?.response?.data?.message ?? "Failed to load seller requests");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [status]);

  async function approve(id: string) {
    await api.patch(`/admin/sellers/${id}/approve`);
    await load();
  }

  async function reject(id: string) {
    await api.patch(`/admin/sellers/${id}/reject`, { reason: "Rejected by admin" });
    await load();
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-800">Demandes Vendeurs</h1>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as any)}
          className="bg-white border rounded-xl px-3 py-2 text-sm"
        >
          <option value="PENDING">En attente</option>
          <option value="ACTIVE">Validés</option>
          <option value="REJECTED">Refusés</option>
        </select>
      </div>

      {error && <div className="mt-4 text-red-600 text-sm">{error}</div>}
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
              <th className="p-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((s) => (
              <tr key={s.id} className="border-t">
                <td className="p-4">
                  <div className="font-medium">{s.full_name}</div>
                  <div className="text-sm text-slate-500">{s.email}</div>
                </td>
                <td className="p-4">{s.shop_name}</td>
                <td className="p-4">{s.category_name ?? "-"}</td>
                <td className="p-4">{s.business_type ?? "-"}</td>
                <td className="p-4">{s.target_audience}</td>
                <td className="p-4">{s.market_level}</td>
                <td className="p-4">{s.commercial_register ?? "-"}</td>
                <td className="p-4">
                  {status === "PENDING" ? (
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => approve(s.id)}
                        className="px-3 py-2 rounded-xl bg-green-100 text-green-700 hover:bg-green-200 text-sm"
                      >
                        Valider
                      </button>
                      <button
                        onClick={() => reject(s.id)}
                        className="px-3 py-2 rounded-xl bg-red-100 text-red-700 hover:bg-red-200 text-sm"
                      >
                        Refuser
                      </button>
                    </div>
                  ) : (
                    <div className="text-right text-sm text-slate-500">{s.status}</div>
                  )}
                </td>
              </tr>
            ))}

            {!loading && items.length === 0 && (
              <tr>
                <td colSpan={8} className="p-6 text-slate-500">
                  Aucun résultat
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}