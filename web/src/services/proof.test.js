import assert from 'node:assert/strict';
import test from 'node:test';
import { createDeliveryReceiptMessage, signDeliveryReceipt } from './proof.js';

const receipt = {
  orderId: '0123456789abcdef'.repeat(4),
  buyerAddress: '11111111111111111111111111111111',
  merchantAddress: 'Stake11111111111111111111111111111111111111',
  amountBaseUnits: '1250000',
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
      receipt.amountBaseUnits,
      String(receipt.expiresAt),
    ].join('\n'),
  );
  assert.deepEqual(message, createDeliveryReceiptMessage(receipt));
});

test('a receipt message changes when the order ID changes', () => {
  const original = createDeliveryReceiptMessage(receipt);
  const replay = createDeliveryReceiptMessage({
    ...receipt,
    orderId: 'fedcba9876543210'.repeat(4),
  });
  assert.notDeepEqual(original, replay);
});

test('rejects invalid addresses, nonpositive amounts, and expired receipts', () => {
  assert.throws(() => createDeliveryReceiptMessage({ ...receipt, buyerAddress: 'not-an-address' }));
  assert.throws(() => createDeliveryReceiptMessage({ ...receipt, amountBaseUnits: '0' }));
  assert.throws(() => createDeliveryReceiptMessage({ ...receipt, amountBaseUnits: '1.5' }));
  assert.throws(() => createDeliveryReceiptMessage({ ...receipt, expiresAt: 1 }));
});

test('signs the exact canonical receipt and rejects unsupported wallet signing', async () => {
  const signature = new Uint8Array(64).fill(7);
  const { message, signature: returnedSignature } = await signDeliveryReceipt({
    signMessage: async (bytes) => {
      assert.deepEqual(bytes, createDeliveryReceiptMessage(receipt));
      return signature;
    },
  }, receipt);
  assert.deepEqual(message, createDeliveryReceiptMessage(receipt));
  assert.deepEqual(returnedSignature, signature);
  await assert.rejects(() => signDeliveryReceipt({}, receipt), /does not support message signing/);
});
