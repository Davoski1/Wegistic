import { Connection, PublicKey } from '@solana/web3.js';
import { HttpError } from './domain.js';

// Configuration
const SOLANA_RPC_URL = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
const PROGRAM_ID = process.env.SOLANA_PROGRAM_ID || 'Hb3nnddWaVAnNF8PPN3xsSNTN8pn9nS9qURg3qMsqU2e';

// Initialize Solana connection
const connection = new Connection(SOLANA_RPC_URL, 'confirmed');

// Reconcile pending transactions from the outbox
export async function reconcilePendingTransactions(pool) {
  console.log('Starting transaction reconciliation...');
  
  const client = await pool.connect();
  try {
    // Process pending outbox events
    const pending = await client.query(
      "SELECT * FROM outbox WHERE processed_at IS NULL AND event_type IN ('order.created', 'proof.submitted', 'dispute.resolution.requested') ORDER BY created_at LIMIT 10"
    );
    
    for (const event of pending.rows) {
      try {
        await processOutboxEvent(client, event);
        await client.query(
          'UPDATE outbox SET processed_at = NOW(), attempts = attempts + 1 WHERE id = $1',
          [event.id]
        );
      } catch (error) {
        console.error(`Failed to process event ${event.id}:`, error);
        await client.query(
          'UPDATE outbox SET attempts = attempts + 1, last_error = $1, available_at = NOW() + INTERVAL \'1 minute\' WHERE id = $2',
          [error.message, event.id]
        );
      }
    }
  } finally {
    client.release();
  }
}

// Process individual outbox events
async function processOutboxEvent(client, event) {
  switch (event.event_type) {
    case 'order.created':
      // Order creation doesn't require chain reconciliation
      break;
      
    case 'proof.submitted':
      // Handle proof submission - this would involve verifying the receipt signature
      // and updating the order state accordingly
      await handleProofSubmission(client, event.payload);
      break;
      
    case 'dispute.resolution.requested':
      // Handle dispute resolution request
      await handleDisputeResolution(client, event.payload);
      break;
  }
}

// Handle proof submission
async function handleProofSubmission(client, payload) {
  const { orderId, receiptSignature } = payload;
  
  // In a real implementation, we would:
  // 1. Verify the receipt signature using Solana's ed25519 verification
  // 2. Check that the signature matches the order's proof commitment
  // 3. Update the order state based on the verification result
  
  console.log(`Processing proof for order ${orderId}`);
  
  // For now, we'll simulate successful verification
  // In reality, this would involve actual cryptographic verification
  const verified = true; // This should be the result of actual verification
  
  if (verified) {
    // Update order state to proof_pending
    await client.query(
      "UPDATE orders SET state = 'proof_pending', updated_at = NOW() WHERE id = $1 AND state IN ('funded', 'in_transit')",
      [orderId]
    );
    
    // Record the proof verification event
    await client.query(
      "INSERT INTO order_events(order_id, event_type, details) VALUES($1, 'proof.verified', $2)",
      [orderId, { verified: true }]
    );
  }
}

// Handle dispute resolution
async function handleDisputeResolution(client, payload) {
  const { orderId, outcome } = payload;
  
  // In a real implementation, we would:
  // 1. Check the on-chain dispute resolution status
  // 2. Update the order state based on the resolution
  
  console.log(`Processing dispute resolution for order ${orderId} with outcome ${outcome}`);
  
  // For now, we'll simulate successful resolution
  const resolved = true;
  
  if (resolved) {
    const newState = outcome === 'release' ? 'settled' : 'refunded';
    
    // Update order state
    await client.query(
      "UPDATE orders SET state = $1, updated_at = NOW() WHERE id = $2 AND state = 'disputed'",
      [newState, orderId]
    );
    
    // Record the resolution event
    await client.query(
      "INSERT INTO order_events(order_id, event_type, details) VALUES($1, 'dispute.resolved', $2)",
      [orderId, { outcome, resolved: true }]
    );
  }
}

// Monitor specific transaction signatures
export async function monitorTransactionSignature(signature, expectedOrderId) {
  try {
    // Wait for transaction confirmation
    const result = await connection.getSignatureStatus(signature, { searchTransactionHistory: true });
    
    if (result.value && result.value.confirmationStatus === 'confirmed') {
      // Transaction is confirmed, get transaction details
      const transaction = await connection.getTransaction(signature, { commitment: 'confirmed' });
      
      if (transaction) {
        // Extract relevant information from transaction
        // This would typically involve parsing instruction data
        return {
          confirmed: true,
          slot: transaction.slot,
          blockTime: transaction.blockTime,
          meta: transaction.meta
        };
      }
    }
    
    return { confirmed: false };
  } catch (error) {
    console.error('Error monitoring transaction:', error);
    return { confirmed: false, error: error.message };
  }
}

// Periodic reconciliation function
export async function startReconciliationWorker(pool, intervalMs = 30000) {
  console.log('Starting reconciliation worker...');
  
  setInterval(async () => {
    try {
      await reconcilePendingTransactions(pool);
    } catch (error) {
      console.error('Reconciliation worker error:', error);
    }
  }, intervalMs);
}