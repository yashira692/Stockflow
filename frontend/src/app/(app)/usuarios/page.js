"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, dateTime } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Alert, Modal, PageHeader } from "@/components/ui";

const EMPTY = { name: "", email: "", password: "", role: "vendedor" };

export default function UsersPage() {
  const { user: me, isAdmin } = useAuth();
  const router = useRouter();
  const [users, setUsers] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  // Protección en el frontend (la real está en el backend con requireRole('admin'))
  useEffect(() => {
    if (!isAdmin) router.replace("/dashboard");
  }, [isAdmin, router]);

  const load = () => api("/users").then(setUsers).catch((e) => setError(e.message));
  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin]);

  async function create(e) {
    e.preventDefault();
    setError("");
    try {
      await api("/users", { method: "POST", body: form });
      setMsg(`Usuario ${form.email} creado`);
      setOpen(false);
      setForm(EMPTY);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function update(u, body, label) {
    try {
      await api(`/users/${u._id}`, { method: "PATCH", body });
      setMsg(label);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!isAdmin) return null;
  const f = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  return (
    <>
      <PageHeader title="Usuarios" subtitle="Gestión de cuentas y roles (solo administradores)">
        <button className="btn-primary" onClick={() => { setError(""); setOpen(true); }}>＋ Nuevo usuario</button>
      </PageHeader>
      <Alert type="success" onClose={() => setMsg("")}>{msg}</Alert>
      {!open && <Alert onClose={() => setError("")}>{error}</Alert>}

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[680px]">
          <thead className="bg-slate-50">
            <tr><th className="th">Usuario</th><th className="th">Rol</th><th className="th">Estado</th><th className="th">Creado</th><th className="th text-right">Acciones</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => {
              const self = u._id === me._id;
              return (
                <tr key={u._id} className={u.active ? "" : "opacity-50"}>
                  <td className="td">
                    <p className="font-medium text-slate-900">{u.name} {self && <span className="text-xs text-slate-400">(tú)</span>}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="td">
                    <select className="input w-auto py-1" value={u.role} disabled={self}
                      onChange={(e) => update(u, { role: e.target.value }, `Rol de ${u.name} cambiado a ${e.target.value}`)}>
                      <option value="admin">admin</option>
                      <option value="vendedor">vendedor</option>
                    </select>
                  </td>
                  <td className="td">
                    <span className={`badge ${u.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                      {u.active ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  <td className="td">{dateTime(u.createdAt)}</td>
                  <td className="td text-right">
                    {!self && (
                      <button className="text-xs font-medium text-slate-600 hover:underline"
                        onClick={() => update(u, { active: !u.active }, `Usuario ${u.active ? "desactivado" : "activado"}`)}>
                        {u.active ? "Desactivar" : "Activar"}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal open={open} title="Nuevo usuario" onClose={() => setOpen(false)}>
        <form onSubmit={create} className="space-y-4">
          {error && <Alert>{error}</Alert>}
          <div><label className="label">Nombre</label><input className="input" required {...f("name")} /></div>
          <div><label className="label">Correo</label><input className="input" type="email" required autoComplete="off" {...f("email")} /></div>
          <div><label className="label">Contraseña (mín. 6)</label><input className="input" type="password" minLength={6} required autoComplete="new-password" {...f("password")} /></div>
          <div>
            <label className="label">Rol</label>
            <select className="input" {...f("role")}><option value="vendedor">vendedor</option><option value="admin">admin</option></select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>Cancelar</button>
            <button className="btn-primary">Crear usuario</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
