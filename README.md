# StockFlow — Sistema de Ventas e Inventario

Proyecto del **Laboratorio N.º 16 · Despliegue y Presentación de Proyecto**.

| Capa | Tecnología | Despliegue sugerido |
|---|---|---|
| Frontend | Next.js 16 (App Router) + Tailwind CSS 4 + Recharts | Vercel |
| Backend | Express 5 (API REST) + JWT + bcrypt + Zod + Helmet | Render |
| Base de datos | MongoDB (Mongoose 9) | MongoDB Atlas (M0 gratis) |

**Módulos:** autenticación con roles (admin / vendedor), productos (inventario con stock mínimo), clientes, ventas con
**pasarela de pagos simulada**, anulación de ventas con reposición de stock, usuarios y **dashboard con gráficos**.

Documentación técnica para la exposición (arquitectura, modelo de colecciones, justificación, flujo, desafíos):
**[docs/PRESENTACION.md](docs/PRESENTACION.md)**

---

## 1. Ejecutar en local

Requisitos: Node.js 20 o superior.

```powershell
# Terminal 1 — API
cd backend
npm install
copy .env.example .env
npm run dev          # http://localhost:4000/api
```

```powershell
# Terminal 2 — Frontend
cd frontend
npm install
copy .env.example .env.local
npm run dev          # http://localhost:3000
```

> Si `MONGODB_URI` está vacío, la API levanta **MongoDB en memoria** y carga datos de ejemplo automáticamente.
> Para usar Atlas en local, pega tu cadena de conexión en `backend/.env`.

> ⚠️ **Windows y rutas largas:** si la carpeta del proyecto tiene una ruta muy larga (más de ~150 caracteres),
> `npm install` puede fallar. Ponla en una ruta corta, por ejemplo `C:\proyectos\stockflow`.

### Cuentas de demostración

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | admin@stockflow.pe | Admin123! |
| Vendedor | vendedor@stockflow.pe | Vendedor123! |
| Vendedor | carlos@stockflow.pe | Vendedor123! |

> Cambia estas contraseñas (o desactiva esos usuarios desde la pantalla de Usuarios) después de la presentación.

### Tarjetas de prueba (pasarela simulada)

| Número | Resultado |
|---|---|
| 4242 4242 4242 4242 | Aprobada |
| 4000 0000 0002 0000 | Rechazada (fondos insuficientes) |
| Cualquier número que no pase Luhn | Rechazada (número inválido) |

No se realiza ningún cobro real, y solo se guardan la marca y los últimos 4 dígitos.

---

## 2. Despliegue en la nube (paso a paso)

### 2.1 Subir el código a GitHub

```powershell
git init
git add .
git commit -m "StockFlow: proyecto final"
git branch -M main
git remote add origin https://github.com/<usuario>/stockflow.git
git push -u origin main
```

### 2.2 Base de datos — MongoDB Atlas

1. Crear cuenta en <https://www.mongodb.com/cloud/atlas> → **Create cluster** → plan **M0 (Free)**.
2. **Database Access** → crear un usuario con contraseña.
3. **Network Access** → *Add IP Address* → `0.0.0.0/0` (Render no tiene IP fija en el plan gratuito).
4. **Connect → Drivers** → copiar la cadena y agregarle el nombre de la base de datos:
   `mongodb+srv://USUARIO:CLAVE@cluster0.xxxxx.mongodb.net/stockflow?retryWrites=true&w=majority`

### 2.3 Backend — Render

**Opción A (Blueprint):** Render → *New* → *Blueprint* → elegir el repo (usa [`render.yaml`](render.yaml)).
**Opción B (manual):** *New* → *Web Service* → repo, y configurar:

| Campo | Valor |
|---|---|
| Root Directory | `backend` |
| Build Command | `npm install --omit=dev` |
| Start Command | `npm start` |
| Health Check Path | `/api/health` |

Variables de entorno:

| Variable | Valor |
|---|---|
| `NODE_ENV` | `production` |
| `MONGODB_URI` | cadena de Atlas |
| `JWT_SECRET` | cadena aleatoria de 32+ caracteres |
| `JWT_EXPIRES_IN` | `8h` |
| `CORS_ORIGIN` | URL de Vercel (se completa después del paso 2.4) |
| `SEED_ON_START` | `true` (carga los datos de demo la primera vez) |

Comprobar en: `https://stockflow-api.onrender.com/api/health` → `{"status":"ok","db":"connected"}`

> El plan gratuito de Render se "duerme" tras 15 min sin uso: abre la URL de health unos minutos **antes** de exponer.

### 2.4 Frontend — Vercel

1. <https://vercel.com> → *Add New Project* → importar el repo.
2. **Root Directory:** `frontend` (Vercel detecta Next.js solo).
3. Variable de entorno: `NEXT_PUBLIC_API_URL = https://stockflow-api.onrender.com/api`
4. *Deploy*. Copiar la URL final (ej. `https://stockflow.vercel.app`).
5. Volver a Render y poner esa URL en `CORS_ORIGIN` (sin `/` al final) → se redespliega solo.

> `NEXT_PUBLIC_*` se incrusta **al compilar**: si cambias la URL de la API, vuelve a desplegar en Vercel.

---

## 3. Estructura

```
stockflow/
├── backend/
│   └── src/
│       ├── config/       env.js (variables de entorno), db.js (conexión Mongo)
│       ├── models/       User, Product, Client, Sale (esquemas Mongoose)
│       ├── middleware/   auth.js (JWT + roles), errors.js (validación y errores)
│       ├── routes/       auth, users, products, clients, sales, reports
│       ├── services/     paymentGateway.js (pasarela simulada)
│       ├── app.js        configuración de Express (helmet, cors, rutas)
│       ├── server.js     arranque
│       └── seed.js       datos de demostración
├── frontend/
│   └── src/
│       ├── app/login/            pantalla de login
│       ├── app/(app)/            rutas protegidas (layout con sidebar)
│       │   ├── dashboard/        KPIs + gráficos
│       │   ├── ventas/nueva/     punto de venta + pago
│       │   ├── ventas/           historial y anulación
│       │   ├── productos/  clientes/  usuarios/
│       ├── context/AuthContext.js  sesión del usuario
│       └── lib/api.js              cliente HTTP hacia Express
├── docs/PRESENTACION.md
└── render.yaml
```

## 4. Endpoints principales

| Método | Ruta | Rol | Descripción |
|---|---|---|---|
| POST | `/api/auth/login` | público | Devuelve JWT + usuario |
| GET | `/api/auth/me` | autenticado | Usuario del token |
| GET/POST/PUT/DELETE | `/api/products` | ver: todos · editar: admin | Inventario |
| GET/POST/PUT | `/api/clients` | todos (eliminar: admin) | Clientes |
| GET/POST | `/api/sales` | todos (vendedor ve solo las suyas) | Ventas + pago |
| PATCH | `/api/sales/:id/cancel` | admin | Anular y reponer stock |
| GET | `/api/reports/dashboard?days=14` | todos | Estadísticas (aggregation) |
| GET/POST/PATCH | `/api/users` | admin | Gestión de usuarios |
| GET | `/api/health` | público | Health check |
