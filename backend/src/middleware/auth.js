const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const { HttpError } = require('./errors');

// Verifica el JWT enviado en el header: Authorization: Bearer <token>
async function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'No autenticado');

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch {
    throw new HttpError(401, 'Token inválido o expirado');
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.active) throw new HttpError(401, 'Usuario no válido');

  req.user = user;
  next();
}

// Autorización por rol: requireRole('admin')
function requireRole(...roles) {
  return (req, _res, next) => {
    if (!roles.includes(req.user.role)) {
      throw new HttpError(403, 'No tienes permisos para esta acción');
    }
    next();
  };
}

function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

module.exports = { requireAuth, requireRole, signToken };
