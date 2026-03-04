import { useEffect, useMemo, useState } from "react";
import StatCard from "../components/StatCard";
import DateRange from "../components/DateRange";
import { Search } from "lucide-react";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
} from "recharts";
import {
  fetchRecentActivities,
  fetchSalesByCategory,
  fetchSummary,
  fetchUserActivity,
  type RecentActivity,
  type SalesByCategory,
  type Summary,
} from "../api/dashboard";

function formatMoneyTND(cents: number) {
  const dt = (cents / 100).toFixed(3); // TND souvent 3 décimales
  return `${dt} DT`;
}

export default function Dashboard() {
  const [from, setFrom] = useState("2026-01-01");
  const [to, setTo] = useState("2026-01-31");

  const [summary, setSummary] = useState<Summary>({
    totalUsers: 0,
    pendingSellers: 0,
    pendingInfluencers: 0,
    totalSalesCents: 0,
    totalCommissionsCents: 0,
  });

  const [userActivity, setUserActivity] = useState<{ week: string; count: number }[]>([]);
  const [salesByCategory, setSalesByCategory] = useState<{ cat: string; value: number }[]>([]);
  const [activities, setActivities] = useState<RecentActivity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
  let mounted = true;

  async function load() {
    setLoading(true);
    try {
      const [s, ua, sc, ra] = await Promise.all([
        fetchSummary(from, to),
        fetchUserActivity(from, to),
        fetchSalesByCategory(from, to),
        fetchRecentActivities(from, to),
      ]);

      if (!mounted) return;

      setSummary(s);
      setUserActivity(ua);

      setSalesByCategory(
        (sc as SalesByCategory[]).map((x) => ({
          cat: x.category,
          value: Math.round(x.totalCents / 100) / 10, // ✅ plus propre (DT)
        }))
      );

      setActivities(ra);
    } catch (e) {
      // optionnel: gérer erreur UI
      console.error(e);
    } finally {
      if (mounted) setLoading(false);
    }
  }

  load();
  return () => {
    mounted = false;
  };
}, [from, to]); // ✅ IMPORTANT

  const kpis = useMemo(
    () => ({
      totalUsers: summary.totalUsers,
      pendingSellers: summary.pendingSellers,
      pendingInfluencers: summary.pendingInfluencers,
      totalSales: formatMoneyTND(summary.totalSalesCents),
      totalCommissions: formatMoneyTND(summary.totalCommissionsCents),
    }),
    [summary]
  );

  function statusPill(s: string) {
    const up = (s || "").toUpperCase();
    if (up === "ACTIVE" || up === "APPROVED" || up === "VALIDÉ") return "bg-green-100 text-green-700";
    if (up === "PENDING" || up === "EN ATTENTE") return "bg-slate-100 text-slate-600";
    if (up === "REJECTED" || up === "CANCELLED") return "bg-red-100 text-red-700";
    return "bg-orange-100 text-orange-700";
  }

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-1 bg-[#2b2b2b] rounded-full" />
          <h1 className="text-2xl font-semibold text-slate-800">Tableau de Bord</h1>
        </div>

        {/* Search (UI seulement pour l’instant) */}
        <div className="relative w-[320px]">
  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#b99a8b]" />

  <input
    type="text"
    placeholder="Rechercher..."
    className="w-full pl-10 pr-4 py-2 rounded-2xl border border-[#f0e3dc] bg-white focus:outline-none focus:ring-2 focus:ring-[#ead0c3] text-sm"
  />
</div>

        {/* Logo */}
        <div className="flex items-center gap-3">
  
  {/* Logo container */}
  <div className="h-12 w-12 rounded-xl bg-white shadow-sm flex items-center justify-center">
    <img
      src="/logo_collabify.jpeg"
      alt="Collabify"
      className="h-10 w-10 object-contain"
    />
  </div>

  {/* Brand */}
  <div className="text-xl font-semibold text-[#a07d6c] tracking-tight">
    Collabify
  </div>

</div>
        
      </div>

      {/* KPI */}
      <div className="mt-6 flex flex-wrap gap-4">
        <StatCard label="Total utilisateurs" value={kpis.totalUsers} active />
        <StatCard label="Vendeurs en Attente" value={kpis.pendingSellers} />
        <StatCard label="Influenceurs en Attente" value={kpis.pendingInfluencers} />
        <StatCard label="Ventes Totales" value={kpis.totalSales} />
        <StatCard label="Totale commissions" value={kpis.totalCommissions} />
      </div>

      {loading && <div className="mt-6 text-slate-500">Chargement dashboard...</div>}

      {/* Charts */}
      {!loading && (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Line chart */}
          <div className="bg-white border rounded-2xl p-5">
            <div className="text-center font-semibold text-slate-700 mb-2">Inscriptions par semaine</div>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={userActivity} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="week" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="count" stroke="#8f6a5a" strokeWidth={3} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Bar chart */}
          <div className="bg-white border rounded-2xl p-5">
            <div className="text-center font-semibold text-slate-700 mb-2">Ventes par Catégorie (Top 10)</div>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={salesByCategory} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="cat" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#8f6a5a" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Activities */}
      <div className="mt-6 flex items-center gap-4">
        <DateRange from={from} to={to} onChange={(a, b) => { setFrom(a); setTo(b); }} />
        <div className="text-xs text-slate-500">Filtre période (UI pour l’instant)</div>
      </div>

      <div className="mt-4 bg-white border rounded-2xl overflow-hidden">
        <div className="px-5 py-4">
          <h2 className="text-lg font-semibold text-[#a07d6c]">Dernières Activités</h2>
        </div>

        <table className="w-full text-left">
          <thead className="bg-[#e9c7ba]">
            <tr>
              <th className="p-4 font-semibold">Utilisateur</th>
              <th className="p-4 font-semibold">Action</th>
              <th className="p-4 font-semibold">Date</th>
              <th className="p-4 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {activities.map((a, idx) => (
              <tr key={idx} className="border-t">
                <td className="p-4">{a.user}</td>
                <td className="p-4 text-slate-600">{a.action}</td>
                <td className="p-4">
                  <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-sm">
                    {new Date(a.date).toLocaleString()}
                  </span>
                </td>
                <td className="p-4">
                  <span className={"inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm " + statusPill(a.status)}>
                    {a.status}
                  </span>
                </td>
              </tr>
            ))}

            {activities.length === 0 && !loading && (
              <tr>
                <td className="p-4 text-slate-500" colSpan={4}>
                  Aucune activité
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}