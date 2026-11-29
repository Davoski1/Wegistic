import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { createLocalJWKSet, exportJWK, SignJWT } from 'jose';
import { createClerkTokenVerifier, resolveClerkRole } from './auth.js';
import { assertTransition, HttpError, validateOrder } from './domain.js';

const wallet = '11111111111111111111111111111111';
const validOrder = {
  id: 'order_01',
  buyerWallet: 'So11111111111111111111111111111111111111112',
  merchantWallet: '11111111111111111111111111111111',
  itemDescription: 'Sample parcel',
  assetMint: 'So11111111111111111111111111111111111111112',
  amountBaseUnits: 1000,
  feeBaseUnits: 10,
  expiresAt: new Date(Date.now() + 60_000).toISOString(),
  proofCommitment: 'a'.repeat(64),
};

test('validates and normalizes immutable order terms', () => {
  const value = validateOrder(validOrder);
  assert.equal(value.proofCommitment, 'a'.repeat(64));
  assert.throws(() => validateOrder({ ...validOrder, amountBaseUnits: 0 }), HttpError);
  assert.throws(() => validateOrder({ ...validOrder, buyerWallet: wallet }), HttpError);
  assert.throws(() => validateOrder({ ...validOrder, expiresAt: new Date(0).toISOString() }), HttpError);
});

test('permits only explicit order state transitions', () => {
  assert.doesNotThrow(() => assertTransition('awaiting_funding', 'funding_pending'));
  assert.throws(() => assertTransition('awaiting_funding', 'settled'), HttpError);
});

test('resolves application roles only from server-owned allowlists', () => {
  const lists = {
    merchant: 'user-merchant',
    buyer: 'user-buyer, user-second-buyer',
    operations: '',
  };
  assert.equal(resolveClerkRole('user-buyer', lists), 'buyer');
  assert.equal(resolveClerkRole('unassigned', lists), null);
  assert.throws(() => resolveClerkRole('user-buyer', { ...lists, merchant: 'user-buyer' }), /multiple application roles/);
});

test('verifies Clerk-style signed tokens, issuer, authorized party, and expiry', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = await exportJWK(publicKey);
  jwk.kid = 'test-key';
  jwk.alg = 'RS256';
  const verify = createClerkTokenVerifier({
    issuer: 'https://test.clerk.accounts.dev',
    authorizedParties: ['http://localhost:5173'],
    jwks: createLocalJWKSet({ keys: [jwk] }),
  });
  const createToken = (claims = {}, expiresAt = '1m') => new SignJWT({
    azp: 'http://localhost:5173',
    ...claims,
  })
    .setProtectedHeader({ alg: 'RS256', kid: 'test-key' })
    .setIssuer('https://test.clerk.accounts.dev')
    .setSubject('user-1')
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .sign(privateKey);
  const user = await verify(`Bearer ${await createToken()}`);
  assert.equal(user.id, 'user-1');
  await assert.rejects(verify(`Bearer ${await createToken({ azp: 'https://unexpected.example' })}`), HttpError);
  await assert.rejects(verify(`Bearer ${await createToken({}, 1)}`), HttpError);
  await assert.rejects(verify('Bearer not-a-jwt'), HttpError);
});
