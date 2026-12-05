const { Router } = require('express');
const { z } = require('zod');
const Client = require('../models/Client');
const Sale = require('../models/Sale');
const { requireAuth, requireRole } = require('../middleware/auth');
const { validate, HttpError } = require('../middleware/errors');

const router = Router();
router.use(requireAuth);

const clientSchema = z.object({
  name: z.string().trim().min(2),
  documentType: z.enum(['DNI', 'RUC', 'CE']).default('DNI'),
  documentNumber: z.string().trim().regex(/^\d{8,12}$/, 'Documento: 8 a 12 dígitos'),
  email: z.union([z.string().trim().email(), z.literal('')]).optional(),
  phone: z.string().trim().optional(),
  address: z.string().trim().optional(),
});

router.get('/', async (req, res) => {
  const filter = {};
  if (req.query.q) {
    const rx = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { documentNumber: rx }, { email: rx }];
  }
  res.json(await Client.find(filter).sort({ name: 1 }));
});

router.post('/', validate(clientSchema), async (req, res) => {
  res.status(201).json(await Client.create(req.body));
});

router.put('/:id', validate(clientSchema.partial()), async (req, res) => {
  const client = await Client.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!client) throw new HttpError(404, 'Cliente no encontrado');
  res.json(client);
});

router.delete('/:id', requireRole('admin'), async (req, res) => {
  const hasSales = await Sale.exists({ client: req.params.id });
  if (hasSales) throw new HttpError(409, 'El cliente tiene ventas registradas, no se puede eliminar');
  const client = await Client.findByIdAndDelete(req.params.id);
  if (!client) throw new HttpError(404, 'Cliente no encontrado');
  res.json({ message: 'Cliente eliminado' });
});

module.exports = router;
