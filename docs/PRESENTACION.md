# StockFlow — Documento técnico para la presentación

Este documento cubre los puntos que pide el laboratorio: **diseño técnico** (B) y **presentación** (C).
Los diagramas están en Mermaid: se ven directamente en GitHub o en VS Code (extensión *Markdown Preview Mermaid*).

---

## B1. Diagrama de colecciones (MongoDB)

```mermaid
erDiagram
    USERS ||--o{ SALES : "registra (seller)"
    CLIENTS |o--o{ SALES : "compra (client, opcional)"
    SALES ||--|{ SALE_ITEMS : "items[] (embebido)"
    PRODUCTS ||--o{ SALE_ITEMS : "referencia (product)"
    SALES ||--|| PAYMENT : "payment (embebido)"

    USERS {
        ObjectId _id PK
        string name
        string email UK
        string password "hash bcrypt, select:false"
        string role "admin | vendedor"
        bool active
        date createdAt
    }
    PRODUCTS {
        ObjectId _id PK
        string sku UK
        string name
        string category
        number price
        number cost
        number stock
        number minStock
        map attributes "flexible: marca, ram, color..."
        bool active "borrado lógico"
    }
    CLIENTS {
        ObjectId _id PK
        string name
        string documentType "DNI | RUC | CE"
        string documentNumber UK
        string email
        string phone
        string address
    }
    SALES {
        ObjectId _id PK
        string code UK "V-000001"
        ObjectId client FK
        ObjectId seller FK
        number subtotal
        number tax "IGV 18%"
        number total
        string status "completada | anulada"
        date createdAt
    }
    SALE_ITEMS {
        ObjectId product FK
        string sku "copia"
        string name "copia"
        number price "precio al momento de la venta"
        number quantity
        number subtotal
    }
    PAYMENT {
        string method "efectivo | tarjeta | yape"
        string status "aprobado | rechazado"
        string transactionId
        string cardBrand
        string last4 "nunca el número completo"
    }
```

**Decisiones de modelado**

- **Referencias** (`seller`, `client`, `items.product`): usuarios, clientes y productos tienen vida propia y se consultan por separado.
- **Documentos embebidos** (`items[]`, `payment`): pertenecen solo a la venta y siempre se leen junto con ella. Se lee
  una venta completa en **una sola consulta**, sin JOIN.
- **Snapshot de precio y nombre** en cada ítem: si mañana el producto sube de precio, la venta histórica no cambia.
- **Borrado lógico** de productos (`active:false`): no se rompen las ventas que los referencian.

---

## B2. Diagrama de arquitectura

```mermaid
flowchart LR
    U["👤 Usuario<br/>(navegador)"]
    subgraph Vercel
        N["Next.js 16<br/>App Router + React 19<br/>Tailwind · Recharts"]
    end
    subgraph Render
        E["Express 5 API REST<br/>helmet · cors · rate-limit<br/>JWT · Zod · bcrypt"]
        P["Pasarela de pagos<br/>simulada"]
    end
    subgraph "MongoDB Atlas"
        DB[("stockflow<br/>users · products<br/>clients · sales")]
    end

    U -- "HTTPS (HTML/JS)" --> N
    N -- "fetch JSON + Authorization: Bearer JWT" --> E
    E -- "Mongoose (TLS)" --> DB
    E --> P
```

| Componente | Responsabilidad | Variables de entorno |
|---|---|---|
| Next.js (Vercel) | Interfaz, sesión en el navegador, gráficos | `NEXT_PUBLIC_API_URL` |
| Express (Render) | Reglas de negocio, autenticación, autorización, validación, cálculos | `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CORS_ORIGIN`, `NODE_ENV` |
| MongoDB Atlas | Persistencia, índices únicos, agregaciones para reportes | (ninguna, se accede vía URI) |

---

## B3. ¿Por qué NoSQL (MongoDB) y no relacional?

| Criterio | MongoDB (elegido) | Relacional (PostgreSQL/MySQL) |
|---|---|---|
| Venta con sus ítems | Un solo documento, se lee y se escribe de una vez | Tablas `ventas` + `detalle_venta` + JOIN |
| Atributos de productos (marca, RAM, talla, color…) | Campo `attributes` flexible por producto | Columnas fijas o tabla EAV extra |
| Historial inmutable | Snapshot embebido de precio/nombre | Hay que copiar columnas igual |
| Reportes | Aggregation Framework (`$group`, `$unwind`, `$lookup`) | SQL `GROUP BY` (también muy bueno) |
| Despliegue gratuito | Atlas M0 permanente | Supabase/Neon también gratis |
| Lenguaje | JSON de extremo a extremo (Mongo ↔ Express ↔ React) | Mapeo objeto-relacional |

**Lo que cedemos (y cómo lo resolvimos):** MongoDB no tiene claves foráneas ni transacciones obligatorias como SQL.
Por eso:
- la integridad la valida la API (Zod + verificación de que el cliente exista + no se elimina un cliente con ventas);
- el descuento de stock se hace con **actualizaciones atómicas condicionales** y *rollback* manual (ver desafío 1).

> Ser honestos en la exposición suma: *un sistema de ventas también podría hacerse perfectamente en SQL*; elegimos
> documentos por la venta embebida y los atributos flexibles del catálogo.

---

## C1. Guion de demostración en vivo (≈ 6–8 min)

1. **Health check** — abrir `https://<api>.onrender.com/api/health` (muestra `db: connected`). *Hacerlo 5 min antes para despertar Render.*
2. **Login como vendedor** (`vendedor@stockflow.pe`). Mostrar que **no** aparece el menú *Usuarios* y que no puede editar productos.
3. **Nueva venta**: buscar productos, agregar al carrito, elegir cliente.
   - Pagar con **tarjeta rechazada** (`4000 0000 0002 0000`) → mensaje de error; el stock **no cambia**.
   - Pagar con **tarjeta aprobada** (`4242 4242 4242 4242`) → comprobante con código de transacción y `•••• 4242`.
4. **Ventas**: el vendedor solo ve **sus** ventas.
5. **Cerrar sesión → login como admin.**
6. **Dashboard**: KPIs, ingresos por día, métodos de pago, top productos, stock bajo, ranking de vendedores.
7. **Productos**: crear un producto con atributos (`marca=Lenovo, ram=16GB`), editar stock, filtro *Solo stock bajo*.
8. **Ventas → anular** la venta del paso 3 → el stock vuelve a subir.
9. **Usuarios**: crear un vendedor nuevo, cambiar rol, desactivarlo.
10. (Opcional) Mostrar en DevTools → *Network* la petición `POST /api/sales` con el header `Authorization: Bearer …`.

---

## C2. Flujo cliente-servidor (cómo se comunican Next y Express)

### Login y uso del token

```mermaid
sequenceDiagram
    autonumber
    actor U as Usuario
    participant N as Next.js (navegador)
    participant E as Express API
    participant DB as MongoDB

    U->>N: correo + contraseña
    N->>E: POST /api/auth/login (JSON)
    E->>E: rate-limit (20 intentos / 15 min) + validación Zod
    E->>DB: findOne({ email }).select('+password')
    DB-->>E: usuario con hash
    E->>E: bcrypt.compare()
    E-->>N: 200 { token (JWT 8h), user }
    N->>N: guarda token en localStorage, AuthContext.user = user
    Note over N,E: En cada petición siguiente
    N->>E: GET /api/products  Authorization: Bearer <JWT>
    E->>E: requireAuth: jwt.verify() + usuario activo
    E->>E: requireRole('admin') si la ruta lo exige → 403 si no
    E->>DB: consulta
    E-->>N: 200 JSON
    Note over N: Si la API responde 401 (token vencido) → se borra el token y se redirige a /login
```

### Registrar una venta (el flujo principal)

```mermaid
sequenceDiagram
    autonumber
    participant N as Next.js (Nueva venta)
    participant E as Express /api/sales
    participant DB as MongoDB
    participant P as Pasarela simulada

    N->>E: POST { items:[{product, quantity}], client, payment }
    E->>E: Zod valida la forma de los datos
    loop por cada producto
        E->>DB: findOneAndUpdate({_id, stock ≥ qty}, {$inc: {stock: -qty}})
        alt no hay stock suficiente
            E->>DB: devolver el stock ya reservado (rollback)
            E-->>N: 409 "Stock insuficiente…"
        end
    end
    E->>E: calcula subtotal, IGV y total con precios de la BD
    E->>P: processPayment(method, total, card)
    alt pago rechazado
        E->>DB: rollback del stock
        E-->>N: 402 "Pago rechazado: …"
    else aprobado
        E->>DB: Sale.create({ items snapshot, payment{last4, transactionId} })
        E-->>N: 201 venta creada
        N->>N: muestra el comprobante y recarga el stock
    end
```

**Puntos clave para explicar:**
- Next.js **nunca** habla con la base de datos; solo con la API (separación de responsabilidades).
- La URL de la API viene de `NEXT_PUBLIC_API_URL`; el frontend no tiene secretos.
- El **servidor recalcula los totales**: el precio que envía el navegador se ignora (no se puede manipular desde DevTools).
- La seguridad real está en el backend (`requireAuth` / `requireRole`). Ocultar menús en el frontend es solo comodidad.

---

## Seguridad y buenas prácticas aplicadas

| Práctica | Dónde |
|---|---|
| Contraseñas con **bcrypt** (nunca en texto plano, `select:false`) | `models/User.js` |
| **JWT** con expiración, secreto en variable de entorno | `middleware/auth.js` |
| **Roles** admin/vendedor en el servidor (401 vs 403) | `requireRole()` en las rutas |
| **Validación** de entrada con Zod → 400 con detalle por campo | `middleware/errors.js` + rutas |
| **Helmet** (cabeceras HTTP seguras) y **CORS** restringido al dominio del frontend | `app.js` |
| **Rate limiting** en login contra fuerza bruta | `routes/auth.routes.js` |
| Mensaje genérico "Credenciales incorrectas" (no revela si existe el correo) | login |
| Límite de tamaño del body (100 kb) | `app.js` |
| En producción, la app **no arranca** sin `MONGODB_URI` o con `JWT_SECRET` corto | `config/env.js` |
| `.env` en `.gitignore`; se versiona solo `.env.example` | raíz |
| Errores 500 sin detalles internos en producción | `errorHandler` |
| Tarjetas: solo se guarda marca + últimos 4 dígitos | `services/paymentGateway.js` |
| Health check para la plataforma | `GET /api/health` |

---

## C3. Desafíos y soluciones

| # | Desafío | Solución |
|---|---|---|
| 1 | **Dos vendedores venden el último producto al mismo tiempo** → stock negativo. | Descuento **atómico condicional**: `findOneAndUpdate({ stock: { $gte: qty } }, { $inc: { stock: -qty } })`. Si no cumple, no descuenta. Si algo falla después (otro producto sin stock o pago rechazado), se hace **rollback** devolviendo lo reservado. |
| 2 | El historial de ventas cambiaba si se editaba un producto. | Guardar un **snapshot** (nombre, SKU, precio) dentro de cada ítem de la venta. |
| 3 | Eliminar un producto rompía las ventas antiguas. | **Borrado lógico** (`active: false`). |
| 4 | Error de **CORS** al conectar Vercel con Render. | `CORS_ORIGIN` como variable de entorno con la URL exacta de Vercel (sin `/` final). |
| 5 | `NEXT_PUBLIC_API_URL` "no cambiaba" en Vercel. | Las variables `NEXT_PUBLIC_*` se incrustan al compilar: hay que **redesplegar**. |
| 6 | Render gratuito tarda ~50 s en la primera petición (cold start). | Health check + abrir la API antes de la demo. |
| 7 | Desarrollar sin instalar MongoDB en cada PC del grupo. | `mongodb-memory-server`: si no hay `MONGODB_URI`, la API levanta una BD en memoria con datos de ejemplo. |
| 8 | En Windows, `npm install` fallaba por **rutas de más de 260 caracteres**. | Mover el proyecto a una ruta corta (`C:\proyectos\stockflow`) y guardar el binario de Mongo en `~/.cache`. |
| 9 | Tailwind v4 no permitía `@apply` de clases propias dentro de `@layer`. | Definirlas con la nueva directiva `@utility`. |
| 10 | Un usuario podía manipular el total desde el navegador. | El total se **calcula en el servidor** con los precios de la base de datos. |
| 11 | Reportes lentos si se calculan en JavaScript. | **Aggregation pipeline** de MongoDB (`$match → $group → $sort`, `$unwind` para ítems, `$lookup` para vendedores). |

---

## Posibles preguntas del jurado (y respuestas cortas)

- **¿Dónde se guarda el token?** En `localStorage`. Es simple y funciona entre dominios distintos (Vercel ↔ Render). La
  alternativa más segura frente a XSS es una cookie `httpOnly` + `SameSite`, pero exige configurar cookies entre dominios.
- **¿Qué pasa si el token expira?** La API responde 401; el frontend borra el token y redirige a `/login?expired=1`.
- **¿Por qué validar en frontend y backend?** El frontend valida por comodidad del usuario; el backend, por seguridad
  (cualquiera puede llamar a la API con Postman).
- **¿Cómo se generan las estadísticas?** Con `Sale.aggregate()` en la base de datos; el frontend solo dibuja con Recharts.
- **¿Es real la pasarela?** Es simulada: valida la tarjeta con el algoritmo de Luhn, simula latencia y genera un ID de
  transacción. Para usar una real (Culqi, Mercado Pago, Stripe) solo se reemplaza `services/paymentGateway.js`.
