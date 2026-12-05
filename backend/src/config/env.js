require('dotenv').config();

// Limpia valores pegados con espacios, comillas o "NOMBRE=" delante (error común al configurar Render)
function clean(name) {
  let v = (process.env[name] || '').trim();
  if (v.startsWith(name + '=')) v = v.slice(name.length + 1).trim();
  v = v.replace(/^["']|["']$/g, '').trim();
  return v;
}

const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 4000,
  MONGODB_URI: clean('MONGODB_URI'),
  JWT_SECRET: process.env.JWT_SECRET || '',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '8h',
  CORS_ORIGIN: (process.env.CORS_ORIGIN || 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  SEED_ON_START: process.env.SEED_ON_START === 'true',
};

env.isProd = env.NODE_ENV === 'production';

// Buenas prácticas: en producción no se permite arrancar sin secretos reales.
if (env.isProd) {
  if (!env.MONGODB_URI) throw new Error('Falta la variable de entorno MONGODB_URI');
  if (!/^mongodb(\+srv)?:\/\//.test(env.MONGODB_URI)) {
    throw new Error(
      'MONGODB_URI debe empezar con "mongodb+srv://". Revisa lo que pegaste en Render (sin espacios ni texto extra).'
    );
  }
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET debe existir y tener al menos 32 caracteres en producción');
  }
} else if (!env.JWT_SECRET) {
  env.JWT_SECRET = 'dev-only-secret-no-usar-en-produccion';
}

module.exports = env;
