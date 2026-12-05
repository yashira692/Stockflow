const { ZodError } = require('zod');
const env = require('../config/env');

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

// Valida req.body con un esquema zod y reemplaza el body por los datos limpios
const validate = (schema) => (req, _res, next) => {
  req.body = schema.parse(req.body);
  next();
};

function notFound(req, _res, next) {
  next(new HttpError(404, `Ruta no encontrada: ${req.method} ${req.originalUrl}`));
}

// Manejador central de errores (Express 5 captura también los errores async)
// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      message: 'Datos inválidos',
      details: err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    });
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0];
    return res.status(409).json({ message: `Ya existe un registro con ese ${field}` });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Identificador inválido' });
  }
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({
    message: status === 500 && env.isProd ? 'Error interno del servidor' : err.message,
    ...(err.details && { details: err.details }),
  });
}

module.exports = { HttpError, validate, notFound, errorHandler };
