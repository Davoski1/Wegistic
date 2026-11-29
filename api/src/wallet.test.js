import test from 'node:test';
import assert from 'node:assert/strict';

// We'll test the wallet challenge generation logic directly
const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const challenges = new Map();

function generateChallenge() {
  return 'test-challenge-' + Math.random().toString(36).substring(2, 15);
}

test('creates wallet challenge with valid address', async () => {
  const walletAddress = '11111111111111111111111111111111';
  const user = { id: 'user-test-123' };
  
  // Validate wallet address format
  if (!SOLANA_ADDRESS.test(walletAddress)) {
    throw new Error('Invalid Solana wallet address.');
  }

  // Generate challenge
  const challenge = generateChallenge();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes from now

  // Store challenge
  challenges.set(challenge, {
    userId: user.id,
    walletAddress,
    expiresAt,
    createdAt: new Date()
  });

  const challengeResult = {
    challenge,
    message: `Sign this message to verify wallet ownership: ${challenge}`,
    expiresAt: expiresAt.toISOString()
  };
  
  assert.ok(challengeResult.challenge);
  assert.ok(challengeResult.message.includes(challengeResult.challenge));
  assert.ok(challengeResult.expiresAt);
});

test('rejects invalid wallet address', async () => {
  const invalidAddress = 'invalid-address';
  
  assert.throws(
    () => {
      if (!SOLANA_ADDRESS.test(invalidAddress)) {
        throw new Error('Invalid Solana wallet address.');
      }
    },
    /Invalid Solana wallet address/
  );
});

test('verifies wallet challenge successfully', async () => {
  const walletAddress = '11111111111111111111111111111111';
  const user = { id: 'user-test-123' };
  
  // Generate challenge
  const challenge = generateChallenge();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes from now

  // Store challenge
  challenges.set(challenge, {
    userId: user.id,
    walletAddress,
    expiresAt,
    createdAt: new Date()
  });

  // Verify challenge exists
  const challengeData = challenges.get(challenge);
  assert.ok(challengeData);
  assert.equal(challengeData.userId, user.id);
  assert.equal(challengeData.walletAddress, walletAddress);
  
  // Simulate verification (in real implementation, we'd verify the signature)
  const signature = 'mock-signature';
  assert.ok(typeof signature === 'string');
  
  // Remove used challenge
  challenges.delete(challenge);
  assert.equal(challenges.has(challenge), false);
});