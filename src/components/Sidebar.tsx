import { NavLink, useNavigate } from "react-router-dom";
import { fetchMe, type Me } from "../api/auth";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Users,
  UserCheck,
  ShoppingBag,
  BadgePercent,
  MessageSquareText,
  LogOut,
  ShieldCheck,
} from "lucide-react";

function itemClass(isActive: boolean) {
  return [
    "group flex items-center gap-3 rounded-2xl px-4 py-3 transition",
    "text-slate-700",
    "hover:bg-[#f2e6df] hover:text-slate-900",
    isActive ? "bg-[#ead0c3] text-slate-900 shadow-sm" : "bg-transparent",
  ].join(" ");
}

function iconWrapClass(isActive: boolean) {
  return [
    "h-10 w-10 rounded-2xl bg-white border border-[#f0e3dc] shadow-sm",
    "flex items-center justify-center",
    isActive ? "ring-1 ring-[#e6c6b8]" : "",
  ].join(" ");
}

function iconClass(isActive: boolean) {
  return [
    "h-5 w-5 transition",
    isActive ? "text-[#a07d6c]" : "text-[#b99a8b]",
    "group-hover:text-[#a07d6c]",
  ].join(" ");
}

export default function Sidebar() {
  const navigate = useNavigate();
  const [me, setMe] = useState<Me | null>(null);

  function logout() {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    navigate("/login", { replace: true });
  }

  useEffect(() => {
    let mounted = true;

    fetchMe()
      .then((data) => {
        if (mounted) setMe(data);
      })
      .catch(() => {
        // token invalide => optionnel: navigate("/login", { replace: true });
      });

    return () => {
      mounted = false;
    };
  }, []);

  const nav = [
    { to: "/dashboard", label: "Tableau de Bord", icon: LayoutDashboard },
    { to: "/users", label: "Utilisateurs", icon: Users },
    { to: "/seller-requests", label: "Demandes Vendeurs", icon: UserCheck },
    { to: "/admin/orders", label: "Commandes", icon: ShoppingBag }, // ✅ adapte si ton route est /admin/orders
    { to: "/admin/commissions", label: "Commissions", icon: BadgePercent }, // ✅ adapte si ton route est /admin/commissions
    { to: "/complaints", label: "Réclamations", icon: MessageSquareText },
  ];

  return (
    <aside className="w-[280px] min-h-screen bg-[#fbf7f5] border-r border-[#f0e3dc] flex flex-col">
      {/* Profile */}
      <div className="p-5">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-white border border-[#f0e3dc] shadow-sm overflow-hidden flex items-center justify-center">
            {me?.avatar_url ? (
              <img src={me.avatar_url} alt="avatar" className="h-full w-full object-cover" />
            ) : (
              <ShieldCheck className="h-6 w-6 text-[#a07d6c]" />
            )}
          </div>

          <div className="min-w-0">
            <div className="font-semibold text-slate-900 truncate">{me?.full_name ?? "..."}</div>
            <div className="text-xs text-slate-500 truncate">{me?.email ?? ""}</div>
            <div className="mt-1 inline-flex items-center rounded-full bg-[#f2e6df] px-2 py-0.5 text-[11px] text-[#8f6a5a]">
              {me?.role ?? "ADMIN"}
            </div>
          </div>
        </div>

        <div className="mt-5 h-px bg-[#f0e3dc]" />
      </div>

      {/* Menu */}
      <nav className="px-3 flex-1">
        <div className="text-xs font-semibold text-slate-500 px-3 mb-2 tracking-wide">MENU</div>

        <div className="space-y-2">
          {nav.map((x) => {
            const Icon = x.icon;

            return (
              <NavLink key={x.to} to={x.to} className={({ isActive }) => itemClass(isActive)}>
                {({ isActive }) => (
                  <>
                    <div className={iconWrapClass(isActive)}>
                      <Icon className={iconClass(isActive)} />
                    </div>

                    <div className="font-medium">{x.label}</div>

                    {/* point actif */}
                    <span
                      className={[
                        "ml-auto h-2 w-2 rounded-full transition",
                        isActive ? "bg-[#a07d6c]" : "bg-transparent",
                      ].join(" ")}
                    />
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Logout */}
      <div className="p-4">
        <button
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 rounded-2xl border border-[#f0e3dc] bg-white px-4 py-3 text-slate-800 hover:bg-[#f2e6df] transition"
        >
          <LogOut className="h-5 w-5 text-[#a07d6c]" />
          <span className="font-medium">Déconnexion</span>
        </button>

        <div className="mt-3 text-center text-[11px] text-slate-400">Collabify Admin</div>
      </div>
    </aside>
  );
}