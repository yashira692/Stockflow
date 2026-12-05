const crypto = require('crypto');

/**
 * PASARELA DE PAGOS SIMULADA.
 * No se conecta a ningún banco: imita la respuesta de una pasarela real.
 *  - efectivo / yape: siempre aprobado
 *  - tarjeta: valida con algoritmo de Luhn; las tarjetas que terminan en 0000 se rechazan
 *    (sirve para demostrar el flujo de pago rechazado en la presentación).
 */

function luhnValid(num) {
  let sum = 0;
  let double = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let d = Number(num[i]);
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

function detectBrand(num) {
  if (/^4/.test(num)) return 'Visa';
  if (/^5[1-5]/.test(num) || /^2[2-7]/.test(num)) return 'Mastercard';
  if (/^3[47]/.test(num)) return 'Amex';
  return 'Otra';
}

async function processPayment({ method, amount, card }) {
  // Simula la latencia de una pasarela externa
  await new Promise((r) => setTimeout(r, 600));
  const transactionId = 'TX-' + crypto.randomBytes(6).toString('hex').toUpperCase();

  if (method !== 'tarjeta') {
    return { method, status: 'aprobado', transactionId };
  }

  const number = String(card?.number || '').replace(/\D/g, '');
  const last4 = number.slice(-4);
  const base = { method, transactionId, cardBrand: detectBrand(number), last4 };

  if (number.length < 13 || number.length > 19 || !luhnValid(number)) {
    return { ...base, status: 'rechazado', reason: 'Número de tarjeta inválido' };
  }
  if (last4 === '0000') {
    return { ...base, status: 'rechazado', reason: 'Fondos insuficientes (simulado)' };
  }
  if (amount <= 0) {
    return { ...base, status: 'rechazado', reason: 'Monto inválido' };
  }
  return { ...base, status: 'aprobado' };
}

module.exports = { processPayment };
