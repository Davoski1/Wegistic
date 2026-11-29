const ORDER_ID_PATTERN = /^[0-9a-f]{64}$/i;
const ADDRESS_PATTERN = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const MAX_AMOUNT_BASE_UNITS = 9_000_000_000_000_000n;

export function createDeliveryReceiptMessage({
  orderId,
  buyerAddress,
  merchantAddress,
  amountBaseUnits,
  expiresAt,
}) {
  if (typeof orderId !== 'string' || !ORDER_ID_PATTERN.test(orderId)) {
    throw new Error('Order ID must be exactly 32 bytes encoded as hexadecimal.');
  }
  if (!ADDRESS_PATTERN.test(buyerAddress) || !ADDRESS_PATTERN.test(merchantAddress)) {
    throw new Error('Buyer and merchant must be valid Solana addresses.');
  }
  if (buyerAddress === merchantAddress) {
    throw new Error('Buyer and merchant addresses must be different.');
  }
  const amountString = typeof amountBaseUnits === 'bigint'
    ? amountBaseUnits.toString()
    : amountBaseUnits;
  if (typeof amountString !== 'string' || !/^[1-9]\d*$/.test(amountString)) {
    throw new Error('Amount must be a positive integer in USDC base units.');
  }
  const amount = BigInt(amountString);
  if (amount > MAX_AMOUNT_BASE_UNITS) {
    throw new Error('Amount exceeds the supported escrow limit.');
  }
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= Math.floor(Date.now() / 1000)) {
    throw new Error('Receipt expiry must be a future Unix timestamp.');
  }

  const canonicalMessage = [
    'wegistics:delivery-receipt:v1',
    orderId.toLowerCase(),
    buyerAddress,
    merchantAddress,
    amountString,
    String(expiresAt),
  ].join('\n');

  return new TextEncoder().encode(canonicalMessage);
}

export async function signDeliveryReceipt(wallet, receipt) {
  if (!wallet || typeof wallet.signMessage !== 'function') {
    throw new Error('The connected wallet does not support message signing.');
  }

  const message = createDeliveryReceiptMessage(receipt);
  const signature = await wallet.signMessage(message);
  if (!(signature instanceof Uint8Array) || signature.length !== 64) {
    throw new Error('The wallet returned an invalid Ed25519 signature.');
  }

  return { message, signature };
}
