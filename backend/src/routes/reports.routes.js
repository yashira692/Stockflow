const { Router } = require('express');
const Sale = require('../models/Sale');
const Product = require('../models/Product');
const Client = require('../models/Client');
const { requireAuth } = require('../middleware/auth');

const router = Router();
router.use(requireAuth);

// GET /api/reports/dashboard?days=14
// Usa el Aggregation Framework de MongoDB para calcular estadísticas en la BD.
router.get('/dashboard', async (req, res) => {
  const days = Math.min(Math.max(Number(req.query.days) || 14, 1), 90);
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - (days - 1));

  const match = { status: 'completada', createdAt: { $gte: since } };
  if (req.user.role !== 'admin') match.seller = req.user._id;

  const [totals, byDay, topProducts, byMethod, bySeller, lowStock, clients] = await Promise.all([
    Sale.aggregate([
      { $match: match },
      { $group: { _id: null, revenue: { $sum: '$total' }, count: { $sum: 1 }, avg: { $avg: '$total' } } },
    ]),
    Sale.aggregate([
      { $match: match },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'America/Lima' } },
          revenue: { $sum: '$total' },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Sale.aggregate([
      { $match: match },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          name: { $first: '$items.name' },
          quantity: { $sum: '$items.quantity' },
          revenue: { $sum: '$items.subtotal' },
        },
      },
      { $sort: { quantity: -1 } },
      { $limit: 5 },
    ]),
    Sale.aggregate([
      { $match: match },
      { $group: { _id: '$payment.method', revenue: { $sum: '$total' }, count: { $sum: 1 } } },
    ]),
    req.user.role === 'admin'
      ? Sale.aggregate([
          { $match: match },
          { $group: { _id: '$seller', revenue: { $sum: '$total' }, count: { $sum: 1 } } },
          { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'seller' } },
          { $project: { revenue: 1, count: 1, name: { $first: '$seller.name' } } },
          { $sort: { revenue: -1 } },
        ])
      : [],
    Product.find({ active: true, $expr: { $lte: ['$stock', '$minStock'] } })
      .sort({ stock: 1 })
      .limit(10),
    Client.countDocuments(),
  ]);

  // Rellenar días sin ventas con 0 para que el gráfico sea continuo
  const map = new Map(byDay.map((d) => [d._id, d]));
  const series = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(since);
    d.setDate(since.getDate() + i);
    const key = d.toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
    const v = map.get(key);
    series.push({ date: key, revenue: v ? Math.round(v.revenue * 100) / 100 : 0, count: v ? v.count : 0 });
  }

  res.json({
    days,
    totals: totals[0] || { revenue: 0, count: 0, avg: 0 },
    series,
    topProducts,
    byMethod,
    bySeller,
    lowStock,
    clients,
  });
});

module.exports = router;
