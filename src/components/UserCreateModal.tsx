import { useState } from "react";
import { createUser } from "../api/users";

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated: () => void; // refresh list
};

export default function UserCreateModal({ open, onClose, onCreated }: Props) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"ADMIN" | "SELLER" | "CLIENT" | "INFLUENCER">("CLIENT");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  if (!open) return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setOk(null);
    setLoading(true);
    try {
      await createUser({ fullName, email, password, role });
      setOk("Utilisateur créé ✅");
      setFullName("");
      setEmail("");
      setPassword("");
      setRole("CLIENT");
      onCreated();
    } catch (e: any) {
      setErr(e?.response?.data?.detail || e?.response?.data?.message || "Erreur création user");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b flex items-center justify-between">
          <div className="font-semibold">Ajouter utilisateur</div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-700">✕</button>
        </div>

        <form onSubmit={submit} className="p-6 space-y-4">
          <div>
            <label className="text-sm text-slate-600">Nom complet</label>
            <input
              className="mt-1 w-full border rounded-xl p-3"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ex: Aya Lassoued"
            />
          </div>

          <div>
            <label className="text-sm text-slate-600">Email</label>
            <input
              className="mt-1 w-full border rounded-xl p-3"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ex: aya@test.com"
            />
          </div>

          <div>
            <label className="text-sm text-slate-600">Mot de passe</label>
            <input
              className="mt-1 w-full border rounded-xl p-3"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="min 8 caractères"
            />
          </div>

          <div>
            <label className="text-sm text-slate-600">Rôle</label>
            <select
              className="mt-1 w-full border rounded-xl p-3 bg-white"
              value={role}
              onChange={(e) => setRole(e.target.value as any)}
            >
              <option value="ADMIN">ADMIN</option>
              <option value="SELLER">SELLER</option>
              <option value="CLIENT">CLIENT</option>
              <option value="INFLUENCER">INFLUENCER</option>
            </select>
            <div className="text-xs text-slate-500 mt-1">
              SELLER / INFLUENCER seront en PENDING (modifiable)
            </div>
          </div>

          {err && <div className="text-sm text-red-600">{err}</div>}
          {ok && <div className="text-sm text-green-700">{ok}</div>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border">
              Annuler
            </button>
            <button
              disabled={loading}
              className="px-4 py-2 rounded-xl bg-black text-white disabled:opacity-50"
            >
              {loading ? "Création..." : "Créer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}