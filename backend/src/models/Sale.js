const mongoose = require('mongoose');

// Cada ítem guarda una "foto" del producto al momento de la venta (nombre y precio),
// así el historial no cambia si luego se edita el producto. Es un documento embebido.
const saleItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    sku: String,
    name: String,
    price: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    subtotal: { type: Number, required: true },
  },
  { _id: false }
);

const paymentSchema = new mongoose.Schema(
  {
    method: { type: String, enum: ['efectivo', 'tarjeta', 'yape'], required: true },
    status: { type: String, enum: ['aprobado', 'rechazado'], required: true },
    transactionId: String,
    cardBrand: String,
    last4: String, // nunca se guarda el número completo de tarjeta
  },
  { _id: false }
);

const saleSchema = new mongoose.Schema(
  {
    code: { type: String, unique: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Client' },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    items: { type: [saleItemSchema], validate: (v) => v.length > 0 },
    subtotal: { type: Number, required: true },
    tax: { type: Number, required: true },
    total: { type: Number, required: true },
    payment: paymentSchema,
    status: { type: String, enum: ['completada', 'anulada'], default: 'completada' },
  },
  { timestamps: true }
);

saleSchema.index({ createdAt: -1 });

saleSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Sale', saleSchema);
