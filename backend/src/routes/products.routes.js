const { Router } = require('express');
const { z } = require('zod');
const Product = require('../models/Product');
const { requireAuth, requireRole } = require('../middleware/auth');
const { validate, HttpError } = require('../middleware/errors');

const router = Router();
router.use(requireAuth);

const productSchema = z.object({
  sku: z.string().trim().min(2),
  name: z.string().trim().min(2),
  category: z.string().trim().min(2),
  price: z.coerce.number().nonnegative(),
  cost: z.coerce.number().nonnegative().default(0),
  stock: z.coerce.number().int().nonnegative(),
  minStock: z.coerce.number().int().nonnegative().default(5),
  attributes: z.record(z.string(), z.string()).optional(),
  active: z.boolean().optional(),
});

// GET /api/products?q=texto&category=X&lowStock=true
router.get('/', async (req, res) => {
  const { q, category, lowStock } = req.query;
  const filter = {};
  if (req.user.role !== 'admin') filter.active = true;
  if (category) filter.category = category;
  if (q) {
    const rx = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { sku: rx }, { category: rx }];
  }
  if (lowStock === 'true') filter.$expr = { $lte: ['$stock', '$minStock'] };
  res.json(await Product.find(filter).sort({ name: 1 }));
});

router.get('/categories', async (_req, res) => {
  res.json(await Product.distinct('category'));
});

router.get('/:id', async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new HttpError(404, 'Producto no encontrado');
  res.json(product);
});

// Crear / editar / eliminar: solo admin
router.post('/', requireRole('admin'), validate(productSchema), async (req, res) => {
  res.status(201).json(await Product.create(req.body));
});

router.put('/:id', requireRole('admin'), validate(productSchema.partial()), async (req, res) => {
  const product = await Product.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!product) throw new HttpError(404, 'Producto no encontrado');
  res.json(product);
});

// Borrado lógico: se desactiva para no romper el historial de ventas
router.delete('/:id', requireRole('admin'), async (req, res) => {
  const product = await Product.findByIdAndUpdate(req.params.id, { active: false }, { new: true });
  if (!product) throw new HttpError(404, 'Producto no encontrado');
  res.json({ message: 'Producto desactivado', product });
});

module.exports = router;
