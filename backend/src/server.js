const env = require('./config/env');
const app = require('./app');
const { connectDB, disconnectDB } = require('./config/db');
const { seedIfEmpty } = require('./seed');

async function start() {
  await connectDB();
  // Con BD en memoria siempre sembramos datos; con Atlas solo si SEED_ON_START=true
  if (env.SEED_ON_START || !env.MONGODB_URI) await seedIfEmpty();

  const server = app.listen(env.PORT, () => {
    console.log(`🚀 API StockFlow escuchando en http://localhost:${env.PORT}/api`);
  });

  const shutdown = async () => {
    server.close();
    await disconnectDB();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('❌ Error al iniciar:', err);
  process.exit(1);
});
