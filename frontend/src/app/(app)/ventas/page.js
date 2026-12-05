"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, dateTime, money } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Alert, Empty, Modal, PageHeader } from "@/components/ui";

export default function SalesPage() {
  const { isAdmin } = useAuth();
  const [sales, setSales] = useState([]);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);

  const load = () =>
    api("/sales").then(setSales).catch((e) => setError(e.message)).finally(() => setLoading(false));

  useEffect(() => {
    load();
  }, []);

  async function cancel(sale) {
    if (!confirm(`¿Anular la venta ${sale.code}? El stock se repondrá.`)) return;
    try {
      await api(`/sales/${sale._id}/cancel`, { method: "PATCH" });
      setMsg(`Venta ${sale.code} anulada y stock repuesto`);
      setSelected(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <PageHeader title="Ventas" subtitle={isAdmin ? "Todas las ventas del negocio" : "Tus ventas registradas"}>
        <Link href="/ventas/nueva" className="btn-primary">＋ Nueva venta</Link>
      </PageHeader>
      <Alert type="success" onClose={() => setMsg("")}>{msg}</Alert>
      <Alert onClose={() => setError("")}>{error}</Alert>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px]">
          <thead className="bg-slate-50">
            <tr>
              <th className="th">Código</th><th className="th">Fecha</th><th className="th">Cliente</th>
              {isAdmin && <th className="th">Vendedor</th>}
              <th className="th">Pago</th><th className="th text-right">Total</th><th className="th">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sales.map((s) => (
              <tr key={s._id} className="cursor-pointer hover:bg-slate-50" onClick={() => setSelected(s)}>
                <td className="td font-mono text-xs font-medium text-indigo-600">{s.code}</td>
                <td className="td whitespace-nowrap">{dateTime(s.createdAt)}</td>
                <td className="td">{s.client?.name || <span className="text-slate-400">Cliente varios</span>}</td>
                {isAdmin && <td className="td">{s.seller?.name}</td>}
                <td className="td capitalize">{s.payment?.method}</td>
                <td className="td text-right font-medium tabular-nums">{money(s.total)}</td>
                <td className="td">
                  <span className={`badge ${s.status === "completada" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                    {s.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && sales.length === 0 && <Empty>Aún no hay ventas.</Empty>}
      </div>

      <Modal open={!!selected} title={`Venta ${selected?.code || ""}`} onClose={() => setSelected(null)} wide>
        {selected && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3">
              <div><p className="label">Fecha</p>{dateTime(selected.createdAt)}</div>
              <div><p className="label">Cliente</p>{selected.client?.name || "Cliente varios"}</div>
              <div><p className="label">Vendedor</p>{selected.seller?.name}</div>
              <div>
                <p className="label">Pago</p>
                <span className="capitalize">{selected.payment?.method}</span>
                {selected.payment?.last4 && ` · ${selected.payment.cardBrand} •••• ${selected.payment.last4}`}
                <p className="font-mono text-xs text-slate-400">{selected.payment?.transactionId}</p>
              </div>
            </div>
            <table className="w-full">
              <thead><tr className="border-b"><th className="th px-0">Producto</th><th className="th text-right">Cant.</th><th className="th text-right">P. unit</th><th className="th pr-0 text-right">Subtotal</th></tr></thead>
              <tbody>
                {selected.items.map((i) => (
                  <tr key={i.product} className="border-b border-slate-100">
                    <td className="py-2">{i.name}<span className="ml-2 font-mono text-xs text-slate-400">{i.sku}</span></td>
                    <td className="py-2 text-right tabular-nums">{i.quantity}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{money(i.price)}</td>
                    <td className="py-2 text-right tabular-nums">{money(i.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="ml-auto w-56 space-y-1">
              <div className="flex justify-between text-slate-500"><span>Subtotal</span><span>{money(selected.subtotal)}</span></div>
              <div className="flex justify-between text-slate-500"><span>IGV</span><span>{money(selected.tax)}</span></div>
              <div className="flex justify-between text-base font-semibold"><span>Total</span><span>{money(selected.total)}</span></div>
            </div>
            {isAdmin && selected.status === "completada" && (
              <div className="flex justify-end">
                <button className="btn-danger" onClick={() => cancel(selected)}>Anular venta</button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
