const mongoose = require('mongoose');
const env = require('./env');

let memoryServer = null;

async function connectDB() {
  let uri = env.MONGODB_URI;

  // En desarrollo, si no hay MONGODB_URI, levantamos una MongoDB en memoria
  // para que el proyecto funcione sin instalar nada extra.
  if (!uri) {
    // Guardar el binario en una ruta corta (Windows falla con rutas > 260 caracteres)
    process.env.MONGOMS_DOWNLOAD_DIR ||= require('path').join(
      require('os').homedir(),
      '.cache',
      'mongodb-binaries'
    );
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri('stockflow');
    console.log('⚠️  MONGODB_URI vacío: usando MongoDB en memoria (los datos se pierden al reiniciar)');
  }

  await mongoose.connect(uri);
  console.log(`✅ MongoDB conectado (${mongoose.connection.name})`);
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
}

module.exports = { connectDB, disconnectDB };
