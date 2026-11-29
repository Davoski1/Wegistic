import { MVP_NETWORK, NETWORKS } from '../config/networks';
import { solanaService } from './solanaService';

/**
 * @typedef {'prepared'|'submitted'|'pending_confirmation'|'confirmed'|'failed'|'needs_review'} ChainStatus
 * @typedef {{orderId: string, intent: 'fund'|'release'|'refund', transaction: object}} PrepareRequest
 * @typedef {{status: ChainStatus, txHash: string, resultCode?: string}} ChainStatusResult
 * @typedef {{orderId: string, signedReceipt: string, buyerAddress: string}} OrderBoundProof
 * @typedef {object} ChainAdapter
 * @property {(request: PrepareRequest) => Promise<object>} prepare Build an unsigned, order-bound transaction.
 * @property {(signedPayload: string) => Promise<{txHash: string}>} submit Submit only a user-signed payload.
 * @property {(txHash: string) => Promise<ChainStatusResult>} inspectStatus Inspect a ledger transaction.
 * @property {(proof: OrderBoundProof) => Promise<boolean>} verifyProof Verify a buyer-signed order-bound receipt.
 */

export const SUPPORTED_MVP_CHAIN = MVP_NETWORK;

/** @returns {ChainAdapter} */
export const getChainService = (networkId = SUPPORTED_MVP_CHAIN) => {
  if (networkId !== SUPPORTED_MVP_CHAIN) {
    throw new Error(`Unsupported or disabled network: ${networkId}`);
  }
  return solanaService;
};

export const getNetworkConfig = (networkId = SUPPORTED_MVP_CHAIN) => {
  if (networkId !== SUPPORTED_MVP_CHAIN) {
    throw new Error(`Unsupported or disabled network: ${networkId}`);
  }
  return NETWORKS[SUPPORTED_MVP_CHAIN];
};
