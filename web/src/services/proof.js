const ORDER_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const ADDRESS_PATTERN = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function createDeliveryReceiptMessage({
  orderId,
  buyerAddress,
  merchantAddress,
  amountLamports,
  expiresAt,
}) {
  if (typeof orderId !== 'string' || !ORDER_ID_PATTERN.test(orderId)) {
    throw new Error('Order ID must use 1 to 128 URL-safe characters.');
  }
  if (!ADDRESS_PATTERN.test(buyerAddress) || !ADDRESS_PATTERN.test(merchantAddress)) {
    throw new Error('Buyer and merchant must be valid Solana addresses.');
  }
  if (buyerAddress === merchantAddress) {
    throw new Error('Buyer and merchant addresses must be different.');
  }
  if (!Number.isSafeInteger(amountLamports) || amountLamports <= 0) {
    throw new Error('Amount must be a positive safe integer in lamports.');
  }
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= Math.floor(Date.now() / 1000)) {
    throw new Error('Receipt expiry must be a future Unix timestamp.');
  }

  const canonicalMessage = [
    'wegistics:delivery-receipt:v1',
    orderId,
    buyerAddress,
    merchantAddress,
    String(amountLamports),
    String(expiresAt),
  ].join('\n');

  return new TextEncoder().encode(canonicalMessage);
}
