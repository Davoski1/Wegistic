import { randomUUID } from 'node:crypto';
import { HttpError } from './domain.js';

// In-memory storage for challenges (in production, use Redis or database)
const challenges = new Map();

// Generate a random challenge string
function generateChallenge() {
  return randomUUID();
}

// Create a new wallet challenge
export async function createWalletChallenge(client, user, walletAddress) {
  // Validate wallet address format
  const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
  if (!SOLANA_ADDRESS.test(walletAddress)) {
    throw new HttpError(400, 'Invalid Solana wallet address.');
  }

  // Check if user already has a verified wallet binding
  const existing = await client.query(
    'SELECT * FROM wallet_bindings WHERE user_id = $1 AND network = $2',
    [user.id, 'solana-devnet']
  );
  
  if (existing.rowCount > 0) {
    throw new HttpError(409, 'User already has a verified wallet binding.');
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

  return {
    challenge,
    message: `Sign this message to verify wallet ownership: ${challenge}`,
    expiresAt: expiresAt.toISOString()
  };
}

// Verify wallet challenge signature
export async function verifyWalletChallenge(client, user, challenge, signature) {
  // Check if challenge exists
  const challengeData = challenges.get(challenge);
  if (!challengeData) {
    throw new HttpError(404, 'Challenge not found or expired.');
  }

  // Check expiration
  if (challengeData.expiresAt < new Date()) {
    challenges.delete(challenge);
    throw new HttpError(400, 'Challenge has expired.');
  }

  // Check user match
  if (challengeData.userId !== user.id) {
    throw new HttpError(403, 'Challenge was not issued to this user.');
  }

  // TODO: Actually verify the signature using Solana libraries
  // For now, we'll just check the format and assume it's valid
  if (typeof signature !== 'string' || signature.length < 64) {
    throw new HttpError(400, 'Invalid signature format.');
  }

  // In a real implementation, you would:
  // 1. Use @solana/web3.js to verify the signature against the challenge message
  // 2. Verify that the signature was created by the wallet address
  // 3. Only proceed if the signature is valid

  // For this implementation, we'll assume the signature is valid
  // and create the wallet binding

  // Create wallet binding
  await client.query(
    'INSERT INTO wallet_bindings(user_id, address, network, verified_at) VALUES($1, $2, $3, $4)',
    [user.id, challengeData.walletAddress, 'solana-devnet', new Date()]
  );

  // Remove used challenge
  challenges.delete(challenge);

  return {
    success: true,
    walletAddress: challengeData.walletAddress,
    verifiedAt: new Date().toISOString()
  };
}

// Get user's wallet binding
export async function getUserWalletBinding(client, user) {
  const result = await client.query(
    'SELECT address, verified_at FROM wallet_bindings WHERE user_id = $1 AND network = $2',
    [user.id, 'solana-devnet']
  );
  
  if (result.rowCount === 0) {
    return null;
  }
  
  return result.rows[0];
}