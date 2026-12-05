"use client";

import { useCallback, useEffect, useState } from "react";
import { api, money } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Alert, Empty, Modal, PageHeader } from "@/components/ui";

const EMPTY = { sku: "", name: "", category: "", price: "", cost: "", stock: "", minStock: 5, attributes: "" };

// Convierte "marca=Lenovo, ram=16GB" <-> { marca: "Lenovo", ram: "16GB" }
const attrsToText = (a) => Object.entries(a || {}).map(([k, v]) => `${k}=${v}`).join(", ");
const textToAttrs = (t) =>
  Object.fromEntries(
    t.split(",").map((s) => s.split("=").map((x) => x.trim())).filter(([k, v]) => k && v)
  );

export default function ProductsPage() {
  const { isAdmin } = useAuth();
  const [products, setProducts] = useState([]);
  const [q, setQ] = useState("");
  const [onlyLow, setOnlyLow] = useState(false);
  const [editing, setEditing] = useState(null); // null | "new" | product
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (onlyLow) params.set("lowStock", "true");
    api(`/products?${params}`)
      .then(setProducts)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [q, onlyLow]);

  useEffect(() => {
    const t = setTimeout(load, 250); // debounce de búsqueda
    return () => clearTimeout(t);
  }, [load]);

  function openForm(p) {
    setError("");
    setEditing(p || "new");
    setForm(p ? { ...p, attributes: attrsToText(p.attributes) } : EMPTY);
  }

  async function save(e) {
    e.preventDefault();
    setError("");
    const body = {
      sku: form.sku, name: form.name, category: form.category,
      price: Number(form.price), cost: Number(form.cost || 0),
      stock: Number(form.stock), minStock: Number(form.minStock || 0),
      attributes: textToAttrs(form.attributes || ""),
    };
    try {
      if (editing === "new") await api("/products", { method: "POST", body });
      else await api(`/products/${editing._id}`, { method: "PUT", body });
      setMsg(editing === "new" ? "Producto creado" : "Producto actualizado");
      setEditing(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggleActive(p) {
    try {
      if (p.active) await api(`/products/${p._id}`, { method: "DELETE" });
      else await api(`/products/${p._id}`, { method: "PUT", body: { active: true } });
      setMsg(p.active ? "Producto desactivado" : "Producto reactivado");
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  const f = (k) => ({ value: form[k] ?? "", onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  return (
    <>
      <PageHeader title="Productos" subtitle={`${products.length} productos en catálogo`}>
        {isAdmin && <button className="btn-primary" onClick={() => openForm()}>＋ Nuevo producto</button>}
      </PageHeader>

      <Alert type="success" onClose={() => setMsg("")}>{msg}</Alert>
      {!editing && <Alert onClose={() => setError("")}>{error}</Alert>}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input className="input max-w-xs" placeholder="Buscar por nombre, SKU o categoría…" value={q}
          onChange={(e) => setQ(e.target.value)} />
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={onlyLow} onChange={(e) => setOnlyLow(e.target.checked)} />
          Solo stock bajo
        </label>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px]">
          <thead className="bg-slate-50">
            <tr>
              <th className="th">SKU</th><th className="th">Producto</th><th className="th">Categoría</th>
              <th className="th text-right">Precio</th><th className="th text-right">Stock</th><th className="th">Estado</th>
              {isAdmin && <th className="th text-right">Acciones</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {products.map((p) => (
              <tr key={p._id} className={p.active ? "" : "opacity-50"}>
                <td className="td font-mono text-xs">{p.sku}</td>
                <td className="td">
                  <p className="font-medium text-slate-900">{p.name}</p>
                  {p.attributes && Object.keys(p.attributes).length > 0 && (
                    <p className="text-xs text-slate-400">{attrsToText(p.attributes)}</p>
                  )}
                </td>
                <td className="td">{p.category}</td>
                <td className="td text-right tabular-nums">{money(p.price)}</td>
                <td className="td text-right tabular-nums">
                  <span className={`badge ${p.lowStock ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>
                    {p.stock}
                  </span>
                </td>
                <td className="td">{p.active ? "Activo" : "Inactivo"}</td>
                {isAdmin && (
                  <td className="td space-x-3 text-right">
                    <button className="text-xs font-medium text-indigo-600 hover:underline" onClick={() => openForm(p)}>Editar</button>
                    <button className="text-xs font-medium text-slate-500 hover:underline" onClick={() => toggleActive(p)}>
                      {p.active ? "Desactivar" : "Activar"}
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && products.length === 0 && <Empty>No hay productos que coincidan.</Empty>}
      </div>

      <Modal open={!!editing} title={editing === "new" ? "Nuevo producto" : "Editar producto"} onClose={() => setEditing(null)}>
        <form onSubmit={save} className="grid grid-cols-2 gap-4">
          {error && <div className="col-span-2"><Alert>{error}</Alert></div>}
          <div><label className="label">SKU</label><input className="input" required {...f("sku")} /></div>
          <div><label className="label">Categoría</label><input className="input" required {...f("category")} /></div>
          <div className="col-span-2"><label className="label">Nombre</label><input className="input" required {...f("name")} /></div>
          <div><label className="label">Precio venta (S/)</label><input className="input" type="number" step="0.01" min="0" required {...f("price")} /></div>
          <div><label className="label">Costo (S/)</label><input className="input" type="number" step="0.01" min="0" {...f("cost")} /></div>
          <div><label className="label">Stock</label><input className="input" type="number" min="0" required {...f("stock")} /></div>
          <div><label className="label">Stock mínimo</label><input className="input" type="number" min="0" {...f("minStock")} /></div>
          <div className="col-span-2">
            <label className="label">Atributos (opcional) — ej: marca=Lenovo, ram=16GB</label>
            <input className="input" {...f("attributes")} />
          </div>
          <div className="col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setEditing(null)}>Cancelar</button>
            <button className="btn-primary">Guardar</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
