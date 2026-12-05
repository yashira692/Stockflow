"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: "▦" },
  { href: "/ventas/nueva", label: "Nueva venta", icon: "＋" },
  { href: "/ventas", label: "Ventas", icon: "≡" },
  { href: "/productos", label: "Productos", icon: "◫" },
  { href: "/clientes", label: "Clientes", icon: "☺" },
  { href: "/usuarios", label: "Usuarios", icon: "⚙", admin: true },
];

// Layout protegido: si no hay sesión, redirige al login.
export default function AppLayout({ children }) {
  const { user, loading, logout, isAdmin } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [user, loading, router]);

  if (loading || !user) {
    return <div className="grid min-h-screen place-items-center text-slate-400">Cargando…</div>;
  }

  const isActive = (href) =>
    href === "/ventas" ? pathname === "/ventas" : pathname === href || pathname.startsWith(href + "/");

  return (
    <div className="min-h-screen lg:pl-60">
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-slate-200 bg-white transition-transform lg:translate-x-0 ${
          menuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center gap-2 px-5 font-semibold">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-600 text-sm text-white">SF</span>
          StockFlow
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {NAV.filter((n) => !n.admin || isAdmin).map((n) => (
            <Link
              key={n.href}
              href={n.href}
              onClick={() => setMenuOpen(false)}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
                isActive(n.href) ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span className="w-4 text-center">{n.icon}</span>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-slate-200 p-4">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="truncate text-xs text-slate-500">{user.email}</p>
          <div className="mt-2 flex items-center justify-between">
            <span className={`badge ${isAdmin ? "bg-indigo-50 text-indigo-700" : "bg-slate-100 text-slate-600"}`}>
              {user.role}
            </span>
            <button onClick={logout} className="text-xs font-medium text-slate-500 hover:text-rose-600">
              Cerrar sesión
            </button>
          </div>
        </div>
      </aside>

      {menuOpen && <div className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden" onClick={() => setMenuOpen(false)} />}

      <header className="sticky top-0 z-20 flex h-14 items-center border-b border-slate-200 bg-white px-4 lg:hidden">
        <button onClick={() => setMenuOpen(true)} className="btn-secondary px-3 py-1.5" aria-label="Abrir menú">☰</button>
        <span className="ml-3 font-semibold">StockFlow</span>
      </header>

      <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}
