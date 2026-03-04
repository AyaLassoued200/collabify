import { useEffect, useState } from "react";
import api from "../api/http";
import { Store, UserCircle2 } from "lucide-react";

function moneyTND(cents: unknown) {
  const n = typeof cents === "number" ? cents : Number(cents);
  const safe = Number.isFinite(n) ? n : 0;
  return `${(safe / 100).toFixed(3)} DT`;
}

type Order = {
  id: string;
  client_name: string;
  client_email?: string;
  client_avatar_url?: string | null;
  status: string;
  total_cents: number;
  created_at: string;
};

type OrderItem = {
  id: string;
  title_snapshot: string;
  qty: number;
  unit_price_cents: number;
  line_total_cents: number;
  size: string | null;
  color: string | null;
  delivered_at: string | null;
  cover_image_url: string | null;
  shop_name: string | null;
  shop_logo_url?: string | null; 
};

type OrderDetails = {
  order: Order;
  items: OrderItem[];
};

export default function AdminOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [details, setDetails] = useState<OrderDetails | null>(null);

  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  async function load() {
    setLoading(true);
    setErr("");
    try {
      const { data } = await api.get("/admin/orders"); // retourne un tableau
      setOrders(Array.isArray(data) ? data : []);
    } catch (e: any) {
      setErr(e?.response?.data?.message ?? "Failed to load orders");
    } finally {
      setLoading(false);
    }
  }

  async function loadDetails(id: string) {
    setSelected(id);
    setErr("");
    try {
      const { data } = await api.get(`/admin/orders/${id}`); // { order, items }
      setDetails(data);
    } catch (e: any) {
      setErr(e?.response?.data?.message ?? "Failed to load order details");
    }
  }

  async function deliverItem(itemId: string) {
    if (!selected) return;
    setErr("");
    try {
      await api.patch(`/admin/orders/items/${itemId}/deliver`);
      await loadDetails(selected);
      await load();
    } catch (e: any) {
      setErr(e?.response?.data?.message ?? "Deliver failed");
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold text-slate-800">Commandes</h1>
        <div className="text-sm text-slate-600">
          Total: <b className="text-slate-800">{orders.length}</b>
        </div>
      </div>

      {err && <div className="mb-4 text-red-600 text-sm">{err}</div>}
      {loading && <div className="mb-4 text-slate-500">Chargement...</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* LISTE */}
        <div className="bg-white border rounded-2xl overflow-hidden">
          {orders.map((o) => {
            const active = o.id === selected;
            return (
              <button
                key={o.id}
                onClick={() => loadDetails(o.id)}
                className={
                  "w-full text-left p-4 border-b transition " +
                  (active ? "bg-[#f7ece6]" : "hover:bg-[#f5f1ed]")
                }
              >
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full overflow-hidden bg-[#f6f3f2] border flex items-center justify-center shrink-0">
                    {o.client_avatar_url ? (
                      <img
                        src={o.client_avatar_url}
                        alt={o.client_name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <UserCircle2 className="h-6 w-6 text-[#a07d6c]" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-slate-800 truncate">{o.client_name}</div>
                    <div className="text-xs text-slate-500 truncate">{o.client_email ?? ""}</div>
                  </div>

                  <span className="text-[11px] px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
                    {o.status}
                  </span>
                </div>

                <div className="mt-2 text-sm text-slate-600">{moneyTND(o.total_cents)}</div>

                <div className="mt-1 text-xs text-slate-500">
                  {new Date(o.created_at).toLocaleString()}
                </div>
              </button>
            );
          })}

          {orders.length === 0 && !loading && (
            <div className="p-6 text-slate-500">Aucune commande</div>
          )}
        </div>

        {/* DETAIL */}
        <div className="bg-white border rounded-2xl p-5">
          {!details && <div className="text-slate-500">Sélectionner une commande</div>}

          {details && (
            <>
              {/* Ligne 1: titre + total */}
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-slate-800">
                  Commande #{details.order.id.slice(0, 8)}
                </h2>
                <div className="text-sm text-slate-600">{moneyTND(details.order.total_cents)}</div>
              </div>

              {/* Ligne 2: client */}
              <div className="mt-3 flex items-center gap-3">
                <div className="h-12 w-12 rounded-full overflow-hidden bg-[#f6f3f2] border flex items-center justify-center shrink-0">
                  {details.order.client_avatar_url ? (
                    <img
                      src={details.order.client_avatar_url}
                      alt={details.order.client_name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <UserCircle2 className="h-7 w-7 text-[#a07d6c]" />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-800 truncate">
                    {details.order.client_name}
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    {details.order.client_email ?? ""}
                  </div>
                </div>

                <span className="ml-auto text-[11px] px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
                  {details.order.status}
                </span>
              </div>

              <div className="mt-2 text-xs text-slate-500">
                {new Date(details.order.created_at).toLocaleString()}
              </div>

              <div className="mt-5 space-y-3">
                {details.items.map((item) => (
                  <div key={item.id} className="border rounded-2xl p-4">
                    <div className="flex items-start gap-3">
                      {/* Cover */}
                      <div className="h-14 w-14 rounded-xl overflow-hidden bg-slate-100 border shrink-0">
                        {item.cover_image_url ? (
                          <img
                            src={item.cover_image_url}
                            alt={item.title_snapshot}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center text-slate-400 text-xs">
                            No image
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        {/* Shop */}
<div className="mt-1 flex items-center gap-2">
  <div className="h-6 w-6 rounded-full overflow-hidden bg-[#f6f3f2] border flex items-center justify-center shrink-0">
    {item.shop_logo_url ? (
      <img
        src={item.shop_logo_url}
        alt={item.shop_name ?? "Boutique"}
        className="h-full w-full object-cover"
      />
    ) : (
      <Store className="h-4 w-4 text-[#a07d6c]" />
    )}
  </div>

  <div className="text-sm text-slate-500 truncate">
    {item.shop_name ?? "Boutique"}
  </div>
</div>

                        <div className="text-sm text-slate-700 mt-1">
                          {item.qty} × {moneyTND(item.unit_price_cents)}{" "}
                          <span className="text-slate-500">=</span>{" "}
                          <b className="text-[#a07d6c]">{moneyTND(item.line_total_cents)}</b>
                        </div>

                        <div className="text-xs text-slate-500 mt-1">
                          Taille: {item.size || "-"} • Couleur: {item.color || "-"}
                        </div>
                      </div>

                      <div className="shrink-0">
                        {item.delivered_at ? (
                          <span className="inline-flex rounded-full px-3 py-1 text-xs bg-green-100 text-green-700">
                            Livré
                          </span>
                        ) : (
                          <button
                            onClick={() => deliverItem(item.id)}
                            className="px-3 py-2 rounded-xl bg-[#e9c7ba] hover:bg-[#dfb8a9] text-sm"
                          >
                            Marquer livré
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                {details.items.length === 0 && (
                  <div className="text-slate-500">Aucune ligne</div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}