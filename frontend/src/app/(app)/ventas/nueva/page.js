"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, money } from "@/lib/api";
import { Alert, Modal, PageHeader } from "@/components/ui";

const TEST_CARDS = [
  { label: "Aprobada", number: "4242 4242 4242 4242" },
  { label: "Rechazada", number: "4000 0000 0002 0000" },
];

export default function NewSalePage() {
  const [products, setProducts] = useState([]);
  const [clients, setClients] = useState([]);
  const [q, setQ] = useState("");
  const [cart, setCart] = useState([]); // [{ product, quantity }]
  const [clientId, setClientId] = useState("");
  const [method, setMethod] = useState("efectivo");
  const [card, setCard] = useState({ number: "", holder: "", exp: "", cvv: "" });
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(false);
  const [receipt, setReceipt] = useState(null);

  const loadProducts = () => api("/products").then((ps) => setProducts(ps.filter((p) => p.active)));

  useEffect(() => {
    loadProducts().catch((e) => setError(e.message));
    api("/clients").then(setClients).catch(() => {});
  }, []);

  const filtered = useMemo(() => {
    const s = q.toLowerCase();
    return products.filter((p) => !s || p.name.toLowerCase().includes(s) || p.sku.toLowerCase().includes(s));
  }, [products, q]);

  // El total que se muestra es solo referencial: el servidor recalcula con los precios reales.
  const total = cart.reduce((s, i) => s + i.product.price * i.quantity, 0);
  const subtotal = total / 1.18;

  function add(p) {
    setError("");
    setCart((c) => {
      const found = c.find((i) => i.product._id === p._id);
      if (found) {
        if (found.quantity >= p.stock) return c;
        return c.map((i) => (i.product._id === p._id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return p.stock > 0 ? [...c, { product: p, quantity: 1 }] : c;
    });
  }

  function setQty(id, qty) {
    setCart((c) =>
      c
        .map((i) => (i.product._id === id ? { ...i, quantity: Math.min(Math.max(qty, 0), i.product.stock) } : i))
        .filter((i) => i.quantity > 0)
    );
  }

  async function checkout() {
    setError("");
    setPaying(true);
    try {
      const sale = await api("/sales", {
        method: "POST",
        body: {
          client: clientId || undefined,
          items: cart.map((i) => ({ product: i.product._id, quantity: i.quantity })),
          payment: { method, ...(method === "tarjeta" && { card: { number: card.number, holder: card.holder } }) },
        },
      });
      setReceipt(sale);
      setCart([]);
      setCard({ number: "", holder: "", exp: "", cvv: "" });
      loadProducts();
    } catch (err) {
      setError(err.message);
      loadProducts(); // refresca stock por si otro vendedor vendió
    } finally {
      setPaying(false);
    }
  }

  const cardOk = method !== "tarjeta" || (card.number.replace(/\D/g, "").length >= 13 && card.holder && card.exp && card.cvv.length >= 3);

  return (
    <>
      <PageHeader title="Nueva venta" subtitle="Agrega productos al carrito y registra el pago" />
      <Alert onClose={() => setError("")}>{error}</Alert>

      <div className="grid gap-6 xl:grid-cols-5">
        {/* Catálogo */}
        <div className="xl:col-span-3">
          <input className="input mb-4" placeholder="Buscar producto por nombre o SKU…" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((p) => {
              const inCart = cart.find((i) => i.product._id === p._id)?.quantity || 0;
              const disabled = p.stock === 0 || inCart >= p.stock;
              return (
                <button key={p._id} onClick={() => add(p)} disabled={disabled}
                  className="card flex flex-col p-4 text-left transition hover:border-indigo-300 hover:shadow disabled:opacity-50">
                  <span className="font-mono text-[11px] text-slate-400">{p.sku}</span>
                  <span className="mt-1 line-clamp-2 text-sm font-medium text-slate-900">{p.name}</span>
                  <span className="mt-auto flex items-end justify-between pt-3">
                    <span className="font-semibold tabular-nums">{money(p.price)}</span>
                    <span className={`badge ${p.lowStock ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"}`}>
                      {p.stock - inCart} disp.
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Carrito y pago */}
        <div className="xl:col-span-2">
          <div className="card sticky top-6 p-5">
            <h2 className="mb-3 font-semibold">Carrito</h2>
            {cart.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-400">Haz clic en un producto para agregarlo.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {cart.map((i) => (
                  <li key={i.product._id} className="flex items-center gap-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{i.product.name}</p>
                      <p className="text-xs text-slate-500">{money(i.product.price)} c/u</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button className="btn-secondary h-7 w-7 p-0" onClick={() => setQty(i.product._id, i.quantity - 1)}>−</button>
                      <span className="w-6 text-center text-sm tabular-nums">{i.quantity}</span>
                      <button className="btn-secondary h-7 w-7 p-0" onClick={() => setQty(i.product._id, i.quantity + 1)}>+</button>
                    </div>
                    <span className="w-20 text-right text-sm font-medium tabular-nums">{money(i.product.price * i.quantity)}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 space-y-1 border-t border-slate-200 pt-3 text-sm">
              <div className="flex justify-between text-slate-500"><span>Subtotal</span><span className="tabular-nums">{money(subtotal)}</span></div>
              <div className="flex justify-between text-slate-500"><span>IGV (18%)</span><span className="tabular-nums">{money(total - subtotal)}</span></div>
              <div className="flex justify-between text-base font-semibold"><span>Total</span><span className="tabular-nums">{money(total)}</span></div>
            </div>

            <div className="mt-4">
              <label className="label">Cliente (opcional)</label>
              <select className="input" value={clientId} onChange={(e) => setClientId(e.target.value)}>
                <option value="">Cliente varios</option>
                {clients.map((c) => <option key={c._id} value={c._id}>{c.name} · {c.documentNumber}</option>)}
              </select>
            </div>

            <div className="mt-4">
              <label className="label">Método de pago</label>
              <div className="grid grid-cols-3 gap-2">
                {["efectivo", "tarjeta", "yape"].map((m) => (
                  <button key={m} type="button" onClick={() => setMethod(m)}
                    className={`btn border capitalize ${method === m ? "border-indigo-500 bg-indigo-50 text-indigo-700" : "border-slate-300 bg-white text-slate-600"}`}>
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {method === "tarjeta" && (
              <div className="mt-4 space-y-3 rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-500">
                  Pasarela simulada — no se realizan cobros reales. Tarjetas de prueba:
                </p>
                <div className="flex gap-2">
                  {TEST_CARDS.map((t) => (
                    <button key={t.label} type="button" className="btn-secondary flex-1 py-1 text-xs"
                      onClick={() => setCard({ number: t.number, holder: "CLIENTE DEMO", exp: "12/30", cvv: "123" })}>
                      {t.label}
                    </button>
                  ))}
                </div>
                <input className="input font-mono" placeholder="Número de tarjeta" inputMode="numeric" autoComplete="off"
                  value={card.number} onChange={(e) => setCard({ ...card, number: e.target.value })} />
                <input className="input" placeholder="Titular" autoComplete="off"
                  value={card.holder} onChange={(e) => setCard({ ...card, holder: e.target.value })} />
                <div className="grid grid-cols-2 gap-2">
                  <input className="input" placeholder="MM/AA" autoComplete="off" value={card.exp} onChange={(e) => setCard({ ...card, exp: e.target.value })} />
                  <input className="input" placeholder="CVV" inputMode="numeric" maxLength={4} autoComplete="off"
                    value={card.cvv} onChange={(e) => setCard({ ...card, cvv: e.target.value.replace(/\D/g, "") })} />
                </div>
              </div>
            )}

            <button className="btn-primary mt-5 w-full py-3" disabled={!cart.length || !cardOk || paying} onClick={checkout}>
              {paying ? "Procesando pago…" : `Cobrar ${money(total)}`}
            </button>
          </div>
        </div>
      </div>

      <Modal open={!!receipt} title="Venta registrada ✔" onClose={() => setReceipt(null)}>
        {receipt && (
          <div className="space-y-4 text-sm">
            <div className="rounded-lg bg-emerald-50 p-3 text-emerald-800">
              Pago <b>{receipt.payment.status}</b> · {receipt.payment.method}
              {receipt.payment.last4 && ` · ${receipt.payment.cardBrand} •••• ${receipt.payment.last4}`}
              <br /><span className="font-mono text-xs">{receipt.payment.transactionId}</span>
            </div>
            <p><b>{receipt.code}</b> · {receipt.client?.name || "Cliente varios"}</p>
            <ul className="divide-y divide-slate-100">
              {receipt.items.map((i) => (
                <li key={i.product} className="flex justify-between py-1.5">
                  <span>{i.quantity} × {i.name}</span><span className="tabular-nums">{money(i.subtotal)}</span>
                </li>
              ))}
            </ul>
            <div className="flex justify-between border-t pt-2 text-base font-semibold"><span>Total</span><span>{money(receipt.total)}</span></div>
            <div className="flex justify-end gap-2">
              <Link href="/ventas" className="btn-secondary">Ver ventas</Link>
              <button className="btn-primary" onClick={() => setReceipt(null)}>Nueva venta</button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
