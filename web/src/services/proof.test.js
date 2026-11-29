import assert from 'node:assert/strict';
import test from 'node:test';
import { createDeliveryReceiptMessage } from './proof.js';

const receipt = {
  orderId: 'order_123',
  buyerAddress: '11111111111111111111111111111111',
  merchantAddress: 'Stake11111111111111111111111111111111111111',
  amountLamports: 1250000,
  expiresAt: Math.floor(Date.now() / 1000) + 3600,
};

test('creates a deterministic receipt bound to order parties, amount, and expiry', () => {
  const message = createDeliveryReceiptMessage(receipt);
  assert.equal(
    new TextDecoder().decode(message),
    [
      'wegistics:delivery-receipt:v1',
      receipt.orderId,
      receipt.buyerAddress,
      receipt.merchantAddress,
      String(receipt.amountLamports),
      String(receipt.expiresAt),
    ].join('\n'),
  );
  assert.deepEqual(message, createDeliveryReceiptMessage(receipt));
});

test('a receipt message changes when the order ID changes', () => {
  const original = createDeliveryReceiptMessage(receipt);
  const replay = createDeliveryReceiptMessage({ ...receipt, orderId: 'order_456' });
  assert.notDeepEqual(original, replay);
});

test('rejects invalid addresses, nonpositive amounts, and expired receipts', () => {
  assert.throws(() => createDeliveryReceiptMessage({ ...receipt, buyerAddress: 'not-an-address' }));
  assert.throws(() => createDeliveryReceiptMessage({ ...receipt, amountLamports: 0 }));
  assert.throws(() => createDeliveryReceiptMessage({ ...receipt, expiresAt: 1 }));
});
