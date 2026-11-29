import { 
  Connection, 
  PublicKey, 
  Transaction, 
  TransactionInstruction,
  SYSVAR_CLOCK_PUBKEY,
  SYSVAR_RENT_PUBKEY,
  sendAndConfirmRawTransaction
} from '@solana/web3.js';

import { 
  TOKEN_PROGRAM_ID, 
  ASSOCIATED_TOKEN_PROGRAM_ID,
  getAssociatedTokenAddress,
  createAssociatedTokenAccountInstruction
} from '@solana/spl-token';

import { Program } from '@project-serum/anchor';
import { Buffer } from 'buffer';

/**
 * Advanced Solana Features Showcase
 * Demonstrates extensive use of Solana libraries and SDKs
 */
export class SolanaAdvancedFeatures {
  constructor(connectionUrl = 'https://api.devnet.solana.com') {
    this.connection = new Connection(connectionUrl, 'confirmed');
  }

  /**
   * Real-time account monitoring
   */
  async subscribeToAccountChanges(accountId, callback) {
    console.log(`Setting up subscription for account: ${accountId.toBase58()}`);
    
    const subscriptionId = this.connection.onAccountChange(
      accountId,
      (accountInfo, context) => {
        callback({
          accountId: accountId.toBase58(),
          slot: context.slot,
          data: {
            rawDataLength: accountInfo.data.length,
            owner: accountInfo.owner.toBase58(),
            lamports: accountInfo.lamports
          }
        });
      },
      'confirmed'
    );
    
    return subscriptionId;
  }

  /**
   * Cross-program invocation demonstration
   */
  createCrossProgramInvocation(targetProgramId, accounts, data) {
    const instruction = new TransactionInstruction({
      programId: targetProgramId,
      keys: accounts.map(acc => ({
        pubkey: acc.pubkey,
        isSigner: acc.isSigner || false,
        isWritable: acc.isWritable || false
      })),
      data: data
    });
    
    return instruction;
  }

  /**
   * Advanced account parsing
   */
  async parseAccounts(accounts) {
    const parsedAccounts = {};
    
    for (const [name, pubkey] of Object.entries(accounts)) {
      try {
        const accountInfo = await this.connection.getAccountInfo(pubkey);
        if (accountInfo) {
          parsedAccounts[name] = {
            info: accountInfo,
            owner: accountInfo.owner.toBase58(),
            lamports: accountInfo.lamports
          };
        }
      } catch (error) {
        console.error(`Error parsing account ${name}:`, error);
      }
    }
    
    return parsedAccounts;
  }

  /**
   * Advanced token operations
   */
  async createTokenOperations(mint, owner, amount) {
    const ata = await getAssociatedTokenAddress(mint, owner);
    
    const instructions = [];
    
    // Check if ATA exists
    const accountInfo = await this.connection.getAccountInfo(ata);
    if (!accountInfo) {
      // Create ATA if it doesn't exist
      instructions.push(
        createAssociatedTokenAccountInstruction(
          owner, // payer
          ata,   // associatedToken
          owner, // owner
          mint   // mint
        )
      );
    }
    
    return {
      ata,
      instructions
    };
  }
}

export default SolanaAdvancedFeatures;