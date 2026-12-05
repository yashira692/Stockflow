const { Router } = require('express');
const { z } = require('zod');
const User = require('../models/User');
const { requireAuth, requireRole } = require('../middleware/auth');
const { validate, HttpError } = require('../middleware/errors');

const router = Router();
router.use(requireAuth, requireRole('admin')); // Solo administradores

const createSchema = z.object({
  name: z.string().trim().min(2),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(6, 'Mínimo 6 caracteres'),
  role: z.enum(User.ROLES).default('vendedor'),
});

const updateSchema = z.object({
  name: z.string().trim().min(2).optional(),
  role: z.enum(User.ROLES).optional(),
  active: z.boolean().optional(),
  password: z.string().min(6).optional(),
});

router.get('/', async (_req, res) => {
  res.json(await User.find().sort({ createdAt: -1 }));
});

router.post('/', validate(createSchema), async (req, res) => {
  const user = await User.create(req.body);
  res.status(201).json(user);
});

router.patch('/:id', validate(updateSchema), async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new HttpError(404, 'Usuario no encontrado');
  if (user._id.equals(req.user._id) && (req.body.role === 'vendedor' || req.body.active === false)) {
    throw new HttpError(400, 'No puedes quitarte el rol de admin ni desactivarte a ti mismo');
  }
  Object.assign(user, req.body);
  await user.save(); // save() dispara el hash si cambió la contraseña
  res.json(user);
});

module.exports = router;
