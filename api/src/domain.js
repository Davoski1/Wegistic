import { randomUUID } from 'node:crypto';

const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const ORDER_ID = /^[A-Za-z0-9_-]{1,128}$/;
const MAX_AMOUNT = 9_000_000_000_000_000;

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function validateOrder(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'A JSON order body is required.');
  }
  const { id, buyerWallet, merchantWallet, itemDescription, assetMint, amountBaseUnits, feeBaseUnits, expiresAt, proofCommitment } = input;
  if (typeof id !== 'string' || !ORDER_ID.test(id)) throw new HttpError(400, 'Invalid order ID.');
  if (!SOLANA_ADDRESS.test(buyerWallet) || !SOLANA_ADDRESS.test(merchantWallet) || buyerWallet === merchantWallet) {
    throw new HttpError(400, 'Buyer and merchant must be different valid Solana addresses.');
  }
  if (typeof itemDescription !== 'string' || itemDescription.trim().length < 1 || itemDescription.length > 500) {
    throw new HttpError(400, 'Item description must contain 1 to 500 characters.');
  }
  if (!SOLANA_ADDRESS.test(assetMint)) throw new HttpError(400, 'Invalid Solana asset mint.');
  if (!Number.isSafeInteger(amountBaseUnits) || amountBaseUnits < 1 || amountBaseUnits > MAX_AMOUNT) {
    throw new HttpError(400, 'Amount is outside the supported positive range.');
  }
  if (!Number.isSafeInteger(feeBaseUnits) || feeBaseUnits < 0 || feeBaseUnits > amountBaseUnits) {
    throw new HttpError(400, 'Fee must be non-negative and no greater than the amount.');
  }
  const expiry = new Date(expiresAt);
  if (!Number.isFinite(expiry.getTime()) || expiry.getTime() <= Date.now()) {
    throw new HttpError(400, 'Order expiry must be a future timestamp.');
  }
  if (typeof proofCommitment !== 'string' || !/^[0-9a-f]{64}$/i.test(proofCommitment)) {
    throw new HttpError(400, 'Proof commitment must be a 32-byte hexadecimal value.');
  }
  return {
    id,
    buyerWallet,
    merchantWallet,
    itemDescription: itemDescription.trim(),
    assetMint,
    amountBaseUnits,
    feeBaseUnits,
    expiresAt: expiry.toISOString(),
    proofCommitment: proofCommitment.toLowerCase(),
  };
}

export function createAttemptId() {
  return randomUUID();
}

export function assertTransition(current, next) {
  const allowed = {
    awaiting_funding: ['funding_pending'],
    funding_pending: ['awaiting_funding', 'funded', 'needs_review'],
    funded: ['in_transit', 'proof_pending', 'disputed', 'needs_review'],
    in_transit: ['proof_pending', 'disputed', 'needs_review'],
    proof_pending: ['settled', 'disputed', 'needs_review'],
    disputed: ['settled', 'refunded', 'needs_review'],
    needs_review: ['disputed', 'settled', 'refunded'],
  };
  if (!allowed[current]?.includes(next)) throw new HttpError(409, `Transition ${current} -> ${next} is not allowed.`);
}
