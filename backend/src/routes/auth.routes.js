const { Router } = require('express');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const User = require('../models/User');
const { signToken, requireAuth } = require('../middleware/auth');
const { validate, HttpError } = require('../middleware/errors');

const router = Router();

// Limita intentos de login para mitigar fuerza bruta
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Demasiados intentos, intenta de nuevo en 15 minutos' },
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email inválido'),
  password: z.string().min(1, 'La contraseña es obligatoria'),
});

// POST /api/auth/login
router.post('/login', loginLimiter, validate(loginSchema), async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  // Mismo mensaje para email o contraseña incorrectos (no revela qué falló)
  if (!user || !user.active || !(await user.comparePassword(password))) {
    throw new HttpError(401, 'Credenciales incorrectas');
  }
  res.json({ token: signToken(user), user });
});

// GET /api/auth/me — devuelve el usuario del token
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
