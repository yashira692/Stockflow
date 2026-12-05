const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const mongoose = require('mongoose');
const env = require('./config/env');
const { notFound, errorHandler } = require('./middleware/errors');

const app = express();

// Render/Railway están detrás de un proxy: necesario para rate-limit por IP real
app.set('trust proxy', 1);

app.use(helmet()); // Cabeceras HTTP de seguridad
app.use(
  cors({
    origin(origin, cb) {
      // Permite herramientas sin origin (curl, Postman) y los orígenes configurados
      if (!origin || env.CORS_ORIGIN.includes(origin)) return cb(null, true);
      cb(new Error(`Origen no permitido por CORS: ${origin}`));
    },
  })
);
app.use(express.json({ limit: '100kb' }));
app.use(morgan(env.isProd ? 'combined' : 'dev'));

// Health check (Render lo usa para saber si el servicio está vivo)
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    uptime: Math.round(process.uptime()),
  });
});

app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/users', require('./routes/users.routes'));
app.use('/api/products', require('./routes/products.routes'));
app.use('/api/clients', require('./routes/clients.routes'));
app.use('/api/sales', require('./routes/sales.routes'));
app.use('/api/reports', require('./routes/reports.routes'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
