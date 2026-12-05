"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Alert, Empty, Modal, PageHeader } from "@/components/ui";

const EMPTY = { name: "", documentType: "DNI", documentNumber: "", email: "", phone: "", address: "" };

export default function ClientsPage() {
  const { isAdmin } = useAuth();
  const [clients, setClients] = useState([]);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(() => {
    api(`/clients${q ? `?q=${encodeURIComponent(q)}` : ""}`).then(setClients).catch((e) => setError(e.message));
  }, [q]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  function openForm(c) {
    setError("");
    setEditing(c || "new");
    setForm(c ? { ...EMPTY, ...c } : EMPTY);
  }

  async function save(e) {
    e.preventDefault();
    setError("");
    const { name, documentType, documentNumber, email, phone, address } = form;
    const body = { name, documentType, documentNumber, email, phone, address };
    try {
      if (editing === "new") await api("/clients", { method: "POST", body });
      else await api(`/clients/${editing._id}`, { method: "PUT", body });
      setMsg(editing === "new" ? "Cliente registrado" : "Cliente actualizado");
      setEditing(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(c) {
    if (!confirm(`¿Eliminar a ${c.name}?`)) return;
    try {
      await api(`/clients/${c._id}`, { method: "DELETE" });
      setMsg("Cliente eliminado");
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  const f = (k) => ({ value: form[k] ?? "", onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  return (
    <>
      <PageHeader title="Clientes" subtitle={`${clients.length} clientes registrados`}>
        <button className="btn-primary" onClick={() => openForm()}>＋ Nuevo cliente</button>
      </PageHeader>

      <Alert type="success" onClose={() => setMsg("")}>{msg}</Alert>
      {!editing && <Alert onClose={() => setError("")}>{error}</Alert>}

      <input className="input mb-4 max-w-xs" placeholder="Buscar por nombre, documento o correo…" value={q}
        onChange={(e) => setQ(e.target.value)} />

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px]">
          <thead className="bg-slate-50">
            <tr>
              <th className="th">Cliente</th><th className="th">Documento</th><th className="th">Contacto</th>
              <th className="th text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {clients.map((c) => (
              <tr key={c._id}>
                <td className="td font-medium text-slate-900">{c.name}</td>
                <td className="td"><span className="badge mr-1 bg-slate-100 text-slate-600">{c.documentType}</span>{c.documentNumber}</td>
                <td className="td">
                  <p>{c.email || "—"}</p>
                  <p className="text-xs text-slate-400">{c.phone}</p>
                </td>
                <td className="td space-x-3 text-right">
                  <button className="text-xs font-medium text-indigo-600 hover:underline" onClick={() => openForm(c)}>Editar</button>
                  {isAdmin && (
                    <button className="text-xs font-medium text-rose-600 hover:underline" onClick={() => remove(c)}>Eliminar</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {clients.length === 0 && <Empty>No hay clientes que coincidan.</Empty>}
      </div>

      <Modal open={!!editing} title={editing === "new" ? "Nuevo cliente" : "Editar cliente"} onClose={() => setEditing(null)}>
        <form onSubmit={save} className="grid grid-cols-3 gap-4">
          {error && <div className="col-span-3"><Alert>{error}</Alert></div>}
          <div className="col-span-3"><label className="label">Nombre o razón social</label><input className="input" required {...f("name")} /></div>
          <div>
            <label className="label">Tipo</label>
            <select className="input" {...f("documentType")}>
              <option>DNI</option><option>RUC</option><option>CE</option>
            </select>
          </div>
          <div className="col-span-2"><label className="label">Número de documento</label><input className="input" required inputMode="numeric" {...f("documentNumber")} /></div>
          <div className="col-span-2"><label className="label">Correo</label><input className="input" type="email" {...f("email")} /></div>
          <div><label className="label">Teléfono</label><input className="input" {...f("phone")} /></div>
          <div className="col-span-3"><label className="label">Dirección</label><input className="input" {...f("address")} /></div>
          <div className="col-span-3 flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setEditing(null)}>Cancelar</button>
            <button className="btn-primary">Guardar</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
