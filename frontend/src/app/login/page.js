"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

const DEMO = [
  { label: "Admin", email: "admin@stockflow.pe", password: "Admin123!" },
  { label: "Vendedor", email: "vendedor@stockflow.pe", password: "Vendedor123!" },
];

export default function LoginPage() {
  const { login, user, loading } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("expired")) {
      // Se lee la URL solo en el navegador (al montar) para evitar diferencias con el HTML prerenderizado
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setError("Tu sesión expiró, vuelve a iniciar sesión.");
    }
  }, []);

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [user, loading, router]);

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setSending(true);
    try {
      await login(form.email, form.password);
      router.replace("/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-indigo-700 p-12 text-white lg:flex">
        <div className="flex items-center gap-2 text-lg font-semibold">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-white/15">SF</span> StockFlow
        </div>
        <div>
          <h1 className="text-4xl font-semibold leading-tight">Ventas e inventario,<br />en un solo lugar.</h1>
          <p className="mt-4 max-w-md text-indigo-100">
            Registra ventas, controla el stock en tiempo real y revisa tus reportes. Next.js · Express · MongoDB.
          </p>
        </div>
        <p className="text-sm text-indigo-200">Laboratorio 16 · Despliegue y Presentación de Proyecto</p>
      </section>

      <section className="flex items-center justify-center p-6">
        <form onSubmit={onSubmit} className="w-full max-w-sm space-y-5">
          <div>
            <h2 className="text-2xl font-semibold">Iniciar sesión</h2>
            <p className="mt-1 text-sm text-slate-500">Ingresa con tu cuenta para continuar.</p>
          </div>

          {error && <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}

          <div>
            <label className="label" htmlFor="email">Correo</label>
            <input id="email" type="email" required className="input" autoComplete="username"
              value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="password">Contraseña</label>
            <input id="password" type="password" required className="input" autoComplete="current-password"
              value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <button className="btn-primary w-full" disabled={sending}>
            {sending ? "Ingresando…" : "Ingresar"}
          </button>

          <div className="rounded-lg border border-dashed border-slate-300 p-3">
            <p className="mb-2 text-xs font-medium text-slate-500">Cuentas de demostración</p>
            <div className="flex gap-2">
              {DEMO.map((d) => (
                <button key={d.label} type="button" className="btn-secondary flex-1 py-1.5 text-xs"
                  onClick={() => setForm({ email: d.email, password: d.password })}>
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        </form>
      </section>
    </main>
  );
}
