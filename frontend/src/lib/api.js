// Cliente HTTP centralizado: toda la comunicación Next.js -> Express pasa por aquí.
export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api";

const TOKEN_KEY = "stockflow_token";

export const tokenStore = {
  get: () => (typeof window === "undefined" ? null : localStorage.getItem(TOKEN_KEY)),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export async function api(path, { method = "GET", body, token } = {}) {
  const auth = token ?? tokenStore.get();
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(auth && { Authorization: `Bearer ${auth}` }), // JWT en cada petición
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "No se pudo conectar con el servidor. ¿Está encendida la API?");
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Token vencido o inválido: cerrar sesión y volver al login
    if (res.status === 401 && path !== "/auth/login" && typeof window !== "undefined") {
      tokenStore.clear();
      window.location.href = "/login?expired=1";
    }
    const detail = data.details?.map((d) => `${d.field}: ${d.message}`).join(" · ");
    throw new ApiError(res.status, detail ? `${data.message} — ${detail}` : data.message || "Error", data.details);
  }
  return data;
}

export const money = (n) =>
  new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" }).format(n || 0);

export const dateTime = (d) =>
  new Date(d).toLocaleString("es-PE", { dateStyle: "short", timeStyle: "short" });
