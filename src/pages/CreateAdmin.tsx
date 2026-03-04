import { useState } from "react";
import { createAdmin } from "../api/admin";

export default function CreateAdmin() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null); setMsg(null);
    try {
      await createAdmin(fullName, email, password);
      setMsg("Admin créé avec succès ✅");
      setFullName(""); setEmail(""); setPassword("");
    } catch (e: any) {
      setErr(e?.response?.data?.message || "Erreur");
    }
  }

  return (
    <div className="p-6 max-w-lg">
      <h1 className="text-xl font-semibold">Créer un Admin</h1>

      <form onSubmit={onSubmit} className="mt-6 space-y-3">
        <input className="w-full border rounded-xl p-3" placeholder="Full name" value={fullName} onChange={e=>setFullName(e.target.value)} />
        <input className="w-full border rounded-xl p-3" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} />
        <input className="w-full border rounded-xl p-3" placeholder="Password" type="password" value={password} onChange={e=>setPassword(e.target.value)} />

        {msg && <div className="text-green-700 text-sm">{msg}</div>}
        {err && <div className="text-red-600 text-sm">{err}</div>}

        <button className="bg-black text-white rounded-xl px-4 py-3">Créer</button>
      </form>
    </div>
  );
}