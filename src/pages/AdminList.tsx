import { useEffect, useState } from "react";
import { listAdmins } from "../api/admin";
import { Link } from "react-router-dom";

export default function AdminList() {
  const [admins, setAdmins] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setErr(null);
    try {
      const data = await listAdmins();
      setAdmins(data);
    } catch (e: any) {
      setErr(e?.response?.data?.message || "Erreur chargement admins");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Admins</h1>
        <Link
          to="/admins/new"
          className="rounded-xl bg-black px-4 py-2 text-white"
        >
          + Créer Admin
        </Link>
      </div>

      {loading && <div className="mt-4 text-slate-500">Chargement...</div>}
      {err && <div className="mt-4 text-red-600">{err}</div>}

      {!loading && !err && (
        <div className="mt-6 overflow-hidden rounded-2xl border bg-white">
          <table className="w-full text-left">
            <thead className="bg-slate-50">
              <tr>
                <th className="p-3 text-sm font-semibold">Nom</th>
                <th className="p-3 text-sm font-semibold">Email</th>
                <th className="p-3 text-sm font-semibold">Status</th>
                <th className="p-3 text-sm font-semibold">Créé le</th>
              </tr>
            </thead>
            <tbody>
              {admins.map((a) => (
                <tr key={a.id} className="border-t">
                  <td className="p-3">{a.full_name}</td>
                  <td className="p-3">{a.email}</td>
                  <td className="p-3">
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-sm">
                      {a.status}
                    </span>
                  </td>
                  <td className="p-3 text-sm text-slate-500">
                    {new Date(a.created_at).toLocaleString()}
                  </td>
                </tr>
              ))}
              {admins.length === 0 && (
                <tr>
                  <td className="p-3 text-slate-500" colSpan={4}>
                    Aucun admin trouvé
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}