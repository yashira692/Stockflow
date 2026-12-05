"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { api, money } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Alert, PageHeader, StatCard } from "@/components/ui";

const METHOD_COLORS = { efectivo: "#10b981", tarjeta: "#6366f1", yape: "#a855f7" };
const shortDate = (s) => new Date(s + "T12:00:00").toLocaleDateString("es-PE", { day: "2-digit", month: "short" });

export default function DashboardPage() {
  const { user, isAdmin } = useAuth();
  const [days, setDays] = useState(14);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api(`/reports/dashboard?days=${days}`).then(setData).catch((e) => setError(e.message));
  }, [days]);

  return (
    <>
      <PageHeader
        title={`Hola, ${user.name.split(" ")[0]}`}
        subtitle={isAdmin ? "Resumen general del negocio" : "Resumen de tus ventas"}
      >
        <select className="input w-auto" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={7}>Últimos 7 días</option>
          <option value={14}>Últimos 14 días</option>
          <option value={30}>Últimos 30 días</option>
        </select>
        <Link href="/ventas/nueva" className="btn-primary">＋ Nueva venta</Link>
      </PageHeader>

      <Alert>{error}</Alert>
      {!data ? (
        <div className="py-20 text-center text-slate-400">Cargando estadísticas…</div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Ingresos" value={money(data.totals.revenue)} hint={`${days} días`} />
            <StatCard label="Ventas" value={data.totals.count} hint="completadas" accent="emerald" />
            <StatCard label="Ticket promedio" value={money(data.totals.avg)} hint="por venta" accent="sky" />
            <StatCard label="Stock bajo" value={data.lowStock.length} hint="productos por reponer" accent="amber" />
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <div className="card p-5 xl:col-span-2">
              <h2 className="mb-4 font-semibold">Ingresos por día</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.series} margin={{ left: 8, right: 8 }}>
                    <defs>
                      <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#6366f1" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="date" tickFormatter={shortDate} tick={{ fontSize: 12, fill: "#64748b" }} />
                    <YAxis tickFormatter={(v) => `S/${v >= 1000 ? (v / 1000).toFixed(1) + "k" : v}`}
                      tick={{ fontSize: 12, fill: "#64748b" }} width={56} />
                    <Tooltip formatter={(v, n) => (n === "revenue" ? [money(v), "Ingresos"] : [v, "Ventas"])}
                      labelFormatter={shortDate} />
                    <Area type="monotone" dataKey="revenue" stroke="#6366f1" strokeWidth={2} fill="url(#rev)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5">
              <h2 className="mb-4 font-semibold">Métodos de pago</h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.byMethod} dataKey="revenue" nameKey="_id" innerRadius={55} outerRadius={85} paddingAngle={2}>
                      {data.byMethod.map((m) => <Cell key={m._id} fill={METHOD_COLORS[m._id] || "#94a3b8"} />)}
                    </Pie>
                    <Tooltip formatter={(v, n) => [money(v), n]} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-2 space-y-1 text-sm">
                {data.byMethod.map((m) => (
                  <li key={m._id} className="flex items-center justify-between">
                    <span className="flex items-center gap-2 capitalize">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: METHOD_COLORS[m._id] }} />
                      {m._id}
                    </span>
                    <span className="tabular-nums text-slate-600">{m.count} · {money(m.revenue)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <div className="card p-5 xl:col-span-2">
              <h2 className="mb-4 font-semibold">Productos más vendidos</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.topProducts} layout="vertical" margin={{ left: 16, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                    <XAxis type="number" tick={{ fontSize: 12, fill: "#64748b" }} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" width={170} tick={{ fontSize: 12, fill: "#334155" }} />
                    <Tooltip formatter={(v) => [v, "Unidades"]} />
                    <Bar dataKey="quantity" fill="#6366f1" radius={[0, 4, 4, 0]} barSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-semibold">Stock bajo</h2>
                <Link href="/productos" className="text-xs font-medium text-indigo-600">Ver productos →</Link>
              </div>
              {data.lowStock.length === 0 ? (
                <p className="text-sm text-slate-400">Todo el inventario está en orden.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {data.lowStock.map((p) => (
                    <li key={p._id} className="flex items-center justify-between py-2 text-sm">
                      <span className="truncate pr-2">{p.name}</span>
                      <span className={`badge ${p.stock === 0 ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-700"}`}>
                        {p.stock} / mín {p.minStock}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {isAdmin && data.bySeller.length > 0 && (
            <div className="card overflow-hidden">
              <h2 className="px-5 pt-5 font-semibold">Ranking de vendedores</h2>
              <table className="mt-3 w-full">
                <thead className="bg-slate-50">
                  <tr><th className="th">Vendedor</th><th className="th text-right">Ventas</th><th className="th text-right">Ingresos</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.bySeller.map((s) => (
                    <tr key={s._id}>
                      <td className="td font-medium">{s.name}</td>
                      <td className="td text-right tabular-nums">{s.count}</td>
                      <td className="td text-right tabular-nums">{money(s.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </>
  );
}
