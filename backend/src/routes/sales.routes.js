const { Router } = require('express');
const { z } = require('zod');
const Sale = require('../models/Sale');
const Product = require('../models/Product');
const Client = require('../models/Client');
const { requireAuth, requireRole } = require('../middleware/auth');
const { validate, HttpError } = require('../middleware/errors');
const { processPayment } = require('../services/paymentGateway');

const router = Router();
router.use(requireAuth);

const TAX_RATE = 0.18; // IGV Perú
const round2 = (n) => Math.round(n * 100) / 100;

const saleSchema = z.object({
  client: z.string().optional(),
  items: z
    .array(z.object({ product: z.string(), quantity: z.coerce.number().int().min(1) }))
    .min(1, 'La venta debe tener al menos un producto'),
  payment: z.object({
    method: z.enum(['efectivo', 'tarjeta', 'yape']),
    card: z.object({ number: z.string(), holder: z.string().optional() }).optional(),
  }),
});

async function nextCode() {
  const count = await Sale.countDocuments();
  return 'V-' + String(count + 1).padStart(6, '0');
}

// Devuelve stock a los productos (se usa en rollback y al anular)
async function restock(items) {
  await Promise.all(
    items.map((i) => Product.updateOne({ _id: i.product }, { $inc: { stock: i.quantity } }))
  );
}

// GET /api/sales — el vendedor solo ve sus ventas; el admin ve todas
router.get('/', async (req, res) => {
  const filter = req.user.role === 'admin' ? {} : { seller: req.user._id };
  const limit = Math.min(Number(req.query.limit) || 100, 500);
  const sales = await Sale.find(filter)
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('client', 'name documentNumber')
    .populate('seller', 'name');
  res.json(sales);
});

router.get('/:id', async (req, res) => {
  const sale = await Sale.findById(req.params.id)
    .populate('client')
    .populate('seller', 'name email');
  if (!sale) throw new HttpError(404, 'Venta no encontrada');
  if (req.user.role !== 'admin' && !sale.seller._id.equals(req.user._id)) {
    throw new HttpError(403, 'No puedes ver esta venta');
  }
  res.json(sale);
});

// POST /api/sales — registra una venta
router.post('/', validate(saleSchema), async (req, res) => {
  const { items, payment, client } = req.body;

  if (client && !(await Client.exists({ _id: client }))) {
    throw new HttpError(400, 'Cliente no existe');
  }

  // 1) Agrupar cantidades por producto (por si se repite en el carrito)
  const qtyByProduct = new Map();
  for (const it of items) qtyByProduct.set(it.product, (qtyByProduct.get(it.product) || 0) + it.quantity);

  // 2) Descontar stock de forma ATÓMICA: solo descuenta si hay stock suficiente.
  //    Evita vender más de lo que hay si dos vendedores venden a la vez.
  const reserved = [];
  const saleItems = [];
  try {
    for (const [productId, quantity] of qtyByProduct) {
      const product = await Product.findOneAndUpdate(
        { _id: productId, active: true, stock: { $gte: quantity } },
        { $inc: { stock: -quantity } },
        { new: true }
      );
      if (!product) {
        const p = await Product.findById(productId);
        throw new HttpError(
          409,
          p ? `Stock insuficiente para "${p.name}" (disponible: ${p.stock})` : 'Producto no encontrado'
        );
      }
      reserved.push({ product: product._id, quantity });
      saleItems.push({
        product: product._id,
        sku: product.sku,
        name: product.name,
        price: product.price,
        quantity,
        subtotal: round2(product.price * quantity),
      });
    }

    // 3) Calcular totales en el SERVIDOR (nunca confiar en precios del cliente)
    const total = round2(saleItems.reduce((s, i) => s + i.subtotal, 0));
    const subtotal = round2(total / (1 + TAX_RATE));
    const tax = round2(total - subtotal);

    // 4) Pasarela de pagos simulada
    const result = await processPayment({ method: payment.method, amount: total, card: payment.card });
    if (result.status !== 'aprobado') {
      throw new HttpError(402, `Pago rechazado: ${result.reason}`);
    }

    // 5) Guardar la venta
    const sale = await Sale.create({
      code: await nextCode(),
      client: client || undefined,
      seller: req.user._id,
      items: saleItems,
      subtotal,
      tax,
      total,
      payment: {
        method: result.method,
        status: result.status,
        transactionId: result.transactionId,
        cardBrand: result.cardBrand,
        last4: result.last4,
      },
    });
    await sale.populate([{ path: 'client', select: 'name documentNumber' }, { path: 'seller', select: 'name' }]);
    res.status(201).json(sale);
  } catch (err) {
    // Rollback: si algo falla, devolvemos el stock reservado
    if (reserved.length) await restock(reserved);
    throw err;
  }
});

// PATCH /api/sales/:id/cancel — anular venta (solo admin), repone stock
router.patch('/:id/cancel', requireRole('admin'), async (req, res) => {
  const sale = await Sale.findOneAndUpdate(
    { _id: req.params.id, status: 'completada' },
    { status: 'anulada' },
    { new: true }
  );
  if (!sale) throw new HttpError(404, 'Venta no encontrada o ya anulada');
  await restock(sale.items);
  res.json(sale);
});

module.exports = router;
