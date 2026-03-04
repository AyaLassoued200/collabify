import { useCallback, useEffect, useMemo, useState } from "react";
import api from "../api/http";

function moneyTND(cents: unknown) {
  const n = typeof cents === "number" ? cents : Number(cents);
  const safe = Number.isFinite(n) ? n : 0;
  return `${(safe / 100).toFixed(3)} DT`;
}

function getApiMessage(err: unknown, fallback: string) {
  const e = err as { response?: { data?: { message?: string } } };
  return e?.response?.data?.message ?? fallback;
}

type SellerCommissionRow = {
  sellerId: string;
  sellerName: string;
  sellerEmail: string;
  shopName: string | null;
  salesCents: number;
  commissionCents: number;
  paid: boolean;
  paidAt: string | null;
};

type InfluencerCommissionRow = {
  influencerId: string;
  influencerName: string;
  influencerEmail: string;
  collabCount: number;
  revenueCents: number;
  commissionCents: number;
  paid: boolean;
  paidAt: string | null;
};

type SummaryResponse = {
  month: string;
  rates: { salesFeePercent: number; collabFeePercent: number; collabFeeFlatCents: number };
  sellers: SellerCommissionRow[];
  influencers: InfluencerCommissionRow[];
};

/**
 * ⚠️ HISTORY doit refléter ce que ton API renvoie.
 * Dans ton backend actuel, /admin/commissions/history renvoie
 * (depuis admin_commission_payouts):
 *  - id, payout_type, seller_id, influencer_id, period_start, period_end,
 *    base_amount_cents, fee_percent, fee_amount_cents, status, paid_at, note, created_at
 * + éventuellement full_name, email (si tu joins users)
 */
type CommissionHistoryRow = {
  id: string;
  payout_type: "SELLER_SALES" | "INFLUENCER_COLLAB";
  seller_id: string | null;
  influencer_id: string | null;
  period_start: string;
  period_end: string;
  base_amount_cents: number;
  fee_percent: string | number;
  fee_amount_cents: number;
  status: string;
  paid_at: string | null;
  note: string | null;
  created_at: string;

  // optionnels si ton backend fait JOIN users
  full_name?: string | null;
  email?: string | null;
};

export default function CommissionsPage() {
  const [month, setMonth] = useState(() => {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    return `${d.getFullYear()}-${m}`;
  });

  const [data, setData] = useState<SummaryResponse | null>(null);
  const [tab, setTab] = useState<"SELLERS" | "INFLUENCERS" | "HISTORY">("SELLERS");
  const [history, setHistory] = useState<CommissionHistoryRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      const r = await api.get(`/admin/commissions/summary?month=${month}`);
      setData(r.data);
    } catch (e) {
      setErr(getApiMessage(e, "Failed to load commissions"));
    } finally {
      setLoading(false);
    }
  }, [month]);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      const r = await api.get(`/admin/commissions/history?limit=50`);
      setHistory(r.data);
    } catch (e) {
      setErr(getApiMessage(e, "Failed to load history"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (tab === "HISTORY") loadHistory();
  }, [tab, loadHistory]);

  const markPaid = useCallback(
    async (entityType: "SELLER" | "INFLUENCER", entityId: string, amountCents: number) => {
      try {
        const safeAmount = Number.isFinite(amountCents) ? amountCents : 0;
        if (safeAmount <= 0) return;

        await api.post("/admin/commissions/pay", { month, entityType, entityId, amountCents: safeAmount });

        await load();
        if (tab === "HISTORY") await loadHistory();
      } catch (e) {
        setErr(getApiMessage(e, "Pay failed"));
      }
    },
    [month, load, loadHistory, tab]
  );

  const totals = useMemo(() => {
    const sellersTotal = (data?.sellers ?? []).reduce((s, x) => s + (Number.isFinite(x.commissionCents) ? x.commissionCents : 0), 0);
    const inflTotal = (data?.influencers ?? []).reduce((s, x) => s + (Number.isFinite(x.commissionCents) ? x.commissionCents : 0), 0);
    return { sellersTotal, inflTotal, global: sellersTotal + inflTotal };
  }, [data]);

  return (
    <div className="p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-800">Commissions</h1>

        <div className="flex items-center gap-3">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="bg-white border rounded-xl px-3 py-2 text-sm"
          />
        </div>
      </div>

      {err && <div className="mt-4 text-red-600 text-sm">{err}</div>}
      {loading && <div className="mt-4 text-slate-500">Chargement...</div>}

      {/* Tabs */}
      <div className="mt-6 flex gap-2">
        <button
          onClick={() => setTab("SELLERS")}
          className={"px-4 py-2 rounded-xl text-sm border " + (tab === "SELLERS" ? "bg-[#e9c7ba]" : "bg-white")}
        >
          Vendeurs
        </button>
        <button
          onClick={() => setTab("INFLUENCERS")}
          className={"px-4 py-2 rounded-xl text-sm border " + (tab === "INFLUENCERS" ? "bg-[#e9c7ba]" : "bg-white")}
        >
          Influenceurs
        </button>
        <button
          onClick={() => setTab("HISTORY")}
          className={"px-4 py-2 rounded-xl text-sm border " + (tab === "HISTORY" ? "bg-[#e9c7ba]" : "bg-white")}
        >
          Historique
        </button>
      </div>

      {/* Totals */}
      {data && tab !== "HISTORY" && (
        <div className="mt-4 bg-white border rounded-2xl p-4 text-sm text-slate-700">
          <div className="flex flex-wrap gap-6">
            <div>
              Fee ventes vendeurs: <b>{data.rates.salesFeePercent}%</b>
            </div>
            <div>
              Fee collabs influenceurs: <b>{data.rates.collabFeePercent}%</b>
            </div>
            {data.rates.collabFeeFlatCents > 0 && (
              <div>
                Fee fixe / collab: <b>{moneyTND(data.rates.collabFeeFlatCents)}</b>
              </div>
            )}
          </div>
          <div className="mt-2">
            Total commissions mois: <b className="text-[#a07d6c]">{moneyTND(totals.global)}</b>
          </div>
        </div>
      )}

      {/* SELLERS */}
      {tab === "SELLERS" && data && (
        <div className="mt-6 bg-white border rounded-2xl overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-[#e9c7ba]">
              <tr>
                <th className="p-4 font-semibold">Vendeur</th>
                <th className="p-4 font-semibold">Boutique</th>
                <th className="p-4 font-semibold">Ventes</th>
                <th className="p-4 font-semibold">Commission Admin</th>
                <th className="p-4 font-semibold">Statut</th>
                <th className="p-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {data.sellers.map((s) => (
                <tr key={s.sellerId} className="border-t">
                  <td className="p-4">
                    <div className="font-medium">{s.sellerName}</div>
                    <div className="text-sm text-slate-500">{s.sellerEmail}</div>
                  </td>
                  <td className="p-4">{s.shopName ?? "-"}</td>
                  <td className="p-4">{moneyTND(s.salesCents)}</td>
                  <td className="p-4 font-semibold text-[#a07d6c]">{moneyTND(s.commissionCents)}</td>
                  <td className="p-4">
                    {s.paid ? (
                      <span className="inline-flex rounded-full px-3 py-1 text-sm bg-green-100 text-green-700">PAYÉ</span>
                    ) : (
                      <span className="inline-flex rounded-full px-3 py-1 text-sm bg-slate-100 text-slate-600">NON PAYÉ</span>
                    )}
                  </td>
                  <td className="p-4">
                    <div className="flex justify-end">
                      <button
                        disabled={s.paid || s.commissionCents <= 0}
                        onClick={() => markPaid("SELLER", s.sellerId, s.commissionCents)}
                        className="px-3 py-2 rounded-xl bg-[#e9c7ba] hover:bg-[#dfb8a9] text-sm disabled:opacity-40"
                      >
                        Marquer payé
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {data.sellers.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-6 text-slate-500">Aucun vendeur</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* INFLUENCERS */}
      {tab === "INFLUENCERS" && data && (
        <div className="mt-6 bg-white border rounded-2xl overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-[#e9c7ba]">
              <tr>
                <th className="p-4 font-semibold">Influenceur</th>
                <th className="p-4 font-semibold">Collabs</th>
                <th className="p-4 font-semibold">Revenue</th>
                <th className="p-4 font-semibold">Commission Admin</th>
                <th className="p-4 font-semibold">Statut</th>
                <th className="p-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {data.influencers.map((i) => (
                <tr key={i.influencerId} className="border-t">
                  <td className="p-4">
                    <div className="font-medium">{i.influencerName}</div>
                    <div className="text-sm text-slate-500">{i.influencerEmail}</div>
                  </td>
                  <td className="p-4">{i.collabCount}</td>
                  <td className="p-4">{moneyTND(i.revenueCents)}</td>
                  <td className="p-4 font-semibold text-[#a07d6c]">{moneyTND(i.commissionCents)}</td>
                  <td className="p-4">
                    {i.paid ? (
                      <span className="inline-flex rounded-full px-3 py-1 text-sm bg-green-100 text-green-700">PAYÉ</span>
                    ) : (
                      <span className="inline-flex rounded-full px-3 py-1 text-sm bg-slate-100 text-slate-600">NON PAYÉ</span>
                    )}
                  </td>
                  <td className="p-4">
                    <div className="flex justify-end">
                      <button
                        disabled={i.paid || i.commissionCents <= 0}
                        onClick={() => markPaid("INFLUENCER", i.influencerId, i.commissionCents)}
                        className="px-3 py-2 rounded-xl bg-[#e9c7ba] hover:bg-[#dfb8a9] text-sm disabled:opacity-40"
                      >
                        Marquer payé
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {data.influencers.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-6 text-slate-500">Aucun influenceur</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* HISTORY */}
      {tab === "HISTORY" && (
        <div className="mt-6 bg-white border rounded-2xl overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-[#e9c7ba]">
              <tr>
                <th className="p-4 font-semibold">Période</th>
                <th className="p-4 font-semibold">Type</th>
                <th className="p-4 font-semibold">Utilisateur</th>
                <th className="p-4 font-semibold">Base</th>
                <th className="p-4 font-semibold">Commission</th>
                <th className="p-4 font-semibold">Payé le</th>
              </tr>
            </thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.id} className="border-t">
                  <td className="p-4">
                    {h.period_start} → {h.period_end}
                  </td>
                  <td className="p-4">{h.payout_type}</td>
                  <td className="p-4">
                    <div className="font-medium">{h.full_name ?? (h.seller_id ?? h.influencer_id ?? "-")}</div>
                    <div className="text-sm text-slate-500">{h.email ?? ""}</div>
                  </td>
                  <td className="p-4">{moneyTND(h.base_amount_cents)}</td>
                  <td className="p-4 font-semibold text-[#a07d6c]">{moneyTND(h.fee_amount_cents)}</td>
                  <td className="p-4 text-slate-600 text-sm">{h.paid_at ? new Date(h.paid_at).toLocaleString() : "-"}</td>
                </tr>
              ))}

              {history.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-6 text-slate-500">Aucun paiement</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}