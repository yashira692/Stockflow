/**
 * Datos de ejemplo para la demo.
 * - Uso automático: al iniciar con BD vacía (BD en memoria o SEED_ON_START=true)
 * - Uso manual:     npm run seed   (requiere MONGODB_URI; BORRA y vuelve a cargar todo)
 */
const crypto = require('crypto');
const User = require('./models/User');
const Product = require('./models/Product');
const Client = require('./models/Client');
const Sale = require('./models/Sale');

const DEMO_USERS = [
  { name: 'Administrador Demo', email: 'admin@stockflow.pe', password: 'Admin123!', role: 'admin' },
  { name: 'Lucía Vendedora', email: 'vendedor@stockflow.pe', password: 'Vendedor123!', role: 'vendedor' },
  { name: 'Carlos Vendedor', email: 'carlos@stockflow.pe', password: 'Vendedor123!', role: 'vendedor' },
];

const PRODUCTS = [
  ['LAP-001', 'Laptop Lenovo IdeaPad 15"', 'Laptops', 2499, 2050, 12, 3, { marca: 'Lenovo', ram: '16GB' }],
  ['LAP-002', 'Laptop HP Pavilion 14"', 'Laptops', 2799, 2300, 8, 3, { marca: 'HP', ram: '16GB' }],
  ['MON-001', 'Monitor LG 24" IPS', 'Monitores', 649, 480, 20, 5, { marca: 'LG', pulgadas: '24' }],
  ['MON-002', 'Monitor Samsung 27" Curvo', 'Monitores', 999, 760, 4, 5, { marca: 'Samsung', pulgadas: '27' }],
  ['TEC-001', 'Teclado Mecánico Redragon', 'Periféricos', 189, 110, 35, 10, { switch: 'Red' }],
  ['MOU-001', 'Mouse Logitech G203', 'Periféricos', 99, 55, 50, 10, { dpi: '8000' }],
  ['MOU-002', 'Mouse Inalámbrico Logitech M170', 'Periféricos', 45, 22, 3, 10, {}],
  ['AUD-001', 'Audífonos HyperX Cloud II', 'Audio', 379, 260, 15, 5, { conexion: 'USB' }],
  ['AUD-002', 'Parlante JBL Flip 6', 'Audio', 499, 350, 10, 4, { color: 'Negro' }],
  ['ALM-001', 'SSD Kingston 1TB NVMe', 'Almacenamiento', 289, 190, 25, 8, { capacidad: '1TB' }],
  ['ALM-002', 'USB SanDisk 64GB', 'Almacenamiento', 29, 12, 80, 20, { capacidad: '64GB' }],
  ['RED-001', 'Router TP-Link Archer AX23', 'Redes', 259, 170, 2, 4, { wifi: 'WiFi 6' }],
  ['ACC-001', 'Webcam Logitech C920', 'Accesorios', 299, 200, 9, 3, { resolucion: '1080p' }],
  ['ACC-002', 'Hub USB-C 7 en 1', 'Accesorios', 129, 70, 18, 5, {}],
];

const CLIENTS = [
  { name: 'María Quispe Huamán', documentType: 'DNI', documentNumber: '45879632', email: 'maria.q@correo.pe', phone: '987654321' },
  { name: 'José Ramírez Torres', documentType: 'DNI', documentNumber: '70123456', email: 'jose.rt@correo.pe', phone: '912345678' },
  { name: 'Inversiones Andinas SAC', documentType: 'RUC', documentNumber: '20601234567', email: 'compras@andinas.pe', phone: '014567890' },
  { name: 'Ana Flores Mendoza', documentType: 'DNI', documentNumber: '46987123', email: 'ana.fm@correo.pe', phone: '955112233' },
  { name: 'TecnoSur EIRL', documentType: 'RUC', documentNumber: '20509876543', email: 'logistica@tecnosur.pe', phone: '054223344' },
];

const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const pick = (arr) => arr[rand(0, arr.length - 1)];
const round2 = (n) => Math.round(n * 100) / 100;

async function seed() {
  const users = [];
  for (const u of DEMO_USERS) users.push(await User.create(u)); // create() aplica el hash
  const products = await Product.insertMany(
    PRODUCTS.map(([sku, name, category, price, cost, stock, minStock, attributes]) => ({
      sku, name, category, price, cost, stock, minStock, attributes,
    }))
  );
  const clients = await Client.insertMany(CLIENTS);

  // Ventas históricas de los últimos 20 días (para que el dashboard tenga datos)
  const sellers = users.filter((u) => u.role === 'vendedor').concat(users[0]);
  const sales = [];
  let n = 1;
  for (let day = 19; day >= 0; day--) {
    const perDay = rand(1, 4);
    for (let k = 0; k < perDay; k++) {
      const date = new Date();
      date.setDate(date.getDate() - day);
      date.setHours(rand(9, 19), rand(0, 59), 0, 0);
      const chosen = [...products].sort(() => Math.random() - 0.5).slice(0, rand(1, 3));
      const items = chosen.map((p) => {
        const quantity = p.price > 1000 ? 1 : rand(1, 3);
        return { product: p._id, sku: p.sku, name: p.name, price: p.price, quantity, subtotal: round2(p.price * quantity) };
      });
      const total = round2(items.reduce((s, i) => s + i.subtotal, 0));
      const subtotal = round2(total / 1.18);
      const method = pick(['efectivo', 'tarjeta', 'tarjeta', 'yape']);
      sales.push({
        code: 'V-' + String(n++).padStart(6, '0'),
        client: Math.random() < 0.8 ? pick(clients)._id : undefined,
        seller: pick(sellers)._id,
        items,
        subtotal,
        tax: round2(total - subtotal),
        total,
        payment: {
          method,
          status: 'aprobado',
          transactionId: 'TX-' + crypto.randomBytes(6).toString('hex').toUpperCase(),
          ...(method === 'tarjeta' && { cardBrand: 'Visa', last4: String(rand(1000, 9999)) }),
        },
        createdAt: date,
        updatedAt: date,
      });
    }
  }
  await Sale.insertMany(sales, { timestamps: false });

  console.log(`🌱 Seed: ${users.length} usuarios, ${products.length} productos, ${clients.length} clientes, ${sales.length} ventas`);
}

async function seedIfEmpty() {
  if ((await User.countDocuments()) > 0) return;
  await seed();
}

module.exports = { seedIfEmpty };

// Ejecución manual: npm run seed
if (require.main === module) {
  const { connectDB, disconnectDB } = require('./config/db');
  (async () => {
    await connectDB();
    await Promise.all([User, Product, Client, Sale].map((m) => m.deleteMany({})));
    await seed();
    await disconnectDB();
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
