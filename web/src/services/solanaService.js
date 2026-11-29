import { AnchorProvider, BN, Program } from '@coral-xyz/anchor';
import {
  PublicKey,
  SystemProgram,
  Ed25519Program,
  SYSVAR_INSTRUCTIONS_PUBKEY,
  Transaction,
} from '@solana/web3.js';
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  getAssociatedTokenAddressSync,
  TOKEN_PROGRAM_ID,
} from '@solana/spl-token';
import escrowIdl from '../../../contracts/wegistics_escrow/target/idl/wegistics_escrow.json';
import { createDeliveryReceiptMessage, signDeliveryReceipt } from './proof.js';

export const PROGRAM_ID = new PublicKey(escrowIdl.address);
export const USDC_MINT = new PublicKey('4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU');
export const DEPLOY_AUTHORITY = new PublicKey('6o124JxczQ5iQ6hSMeqbYmV71Wg5pd2mLWZPPBCEt2FP');

const ORDER_SEED = new TextEncoder().encode('wegistics-order-v1');
const CONFIG_SEED = new TextEncoder().encode('wegistics-config-v1');
const USDC_DECIMALS = 6;
const MAX_AMOUNT = 9_000_000_000_000_000n;
const RECEIPT_WINDOW_SECONDS = 24 * 60 * 60;
const REFUND_WINDOW_SECONDS = 7 * 24 * 60 * 60;

if (PROGRAM_ID.toBase58() !== 'Hb3nnddWaVAnNF8PPN3xsSNTN8pn9nS9qURg3qMsqU2e') {
  throw new Error('The generated escrow IDL does not match the configured Devnet program ID.');
}

export function parseUsdcBaseUnits(value, { allowZero = false } = {}) {
  if (typeof value !== 'string' || !/^(?:0|[1-9]\d*)(?:\.\d{1,6})?$/.test(value)) {
    throw new Error('Enter a USDC amount with no more than six decimal places.');
  }

  const [whole, fraction = ''] = value.split('.');
  const baseUnits = BigInt(whole) * 10n ** BigInt(USDC_DECIMALS)
    + BigInt(fraction.padEnd(USDC_DECIMALS, '0') || '0');
  if ((!allowZero && baseUnits === 0n) || baseUnits > MAX_AMOUNT) {
    throw new Error('USDC amount must be positive and within the supported escrow limit.');
  }
  return baseUnits;
}

export function formatUsdc(baseUnits) {
  const amount = BigInt(baseUnits);
  const whole = amount / 10n ** BigInt(USDC_DECIMALS);
  const fraction = (amount % 10n ** BigInt(USDC_DECIMALS))
    .toString()
    .padStart(USDC_DECIMALS, '0')
    .replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : whole.toString();
}

export function createOrderId() {
  if (!globalThis.crypto?.getRandomValues) {
    throw new Error('A secure browser random-number generator is required to create an order ID.');
  }
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(32));
  return {
    bytes,
    hex: Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(''),
  };
}

export function deriveOrderAddress(orderIdBytes) {
  if (!(orderIdBytes instanceof Uint8Array) || orderIdBytes.length !== 32) {
    throw new Error('Order ID must contain exactly 32 bytes.');
  }
  return PublicKey.findProgramAddressSync([ORDER_SEED, orderIdBytes], PROGRAM_ID)[0];
}

export function createSolanaService(connection, anchorWallet, messageWallet) {
  const provider = anchorWallet
    ? new AnchorProvider(connection, anchorWallet, {
      commitment: 'confirmed',
      preflightCommitment: 'confirmed',
    })
    : null;
  const program = provider ? new Program(escrowIdl, provider) : null;

  function requireProgram() {
    if (!program || !anchorWallet?.publicKey) {
      throw new Error('Connect a Solana wallet before requesting escrow data or signing an action.');
    }
    return program;
  }

  async function requireDeployedProgram() {
    const info = await connection.getAccountInfo(PROGRAM_ID, 'confirmed');
    if (!info?.executable) {
      throw new Error(`The escrow program is not deployed at ${PROGRAM_ID.toBase58()} on Devnet.`);
    }
  }

  async function getConfigAddress() {
    return PublicKey.findProgramAddressSync([CONFIG_SEED], PROGRAM_ID)[0];
  }

  async function getAssociatedAddress(owner, allowOwnerOffCurve = false) {
    return getAssociatedTokenAddressSync(
      USDC_MINT,
      owner,
      allowOwnerOffCurve,
      TOKEN_PROGRAM_ID,
      ASSOCIATED_TOKEN_PROGRAM_ID,
    );
  }

  function createAssociatedAccountInstruction(payer, owner, allowOwnerOffCurve = false) {
    const address = getAssociatedTokenAddressSync(
      USDC_MINT,
      owner,
      allowOwnerOffCurve,
      TOKEN_PROGRAM_ID,
      ASSOCIATED_TOKEN_PROGRAM_ID,
    );
    return {
      address,
      instruction: createAssociatedTokenAccountIdempotentInstruction(
        payer,
        address,
        owner,
        USDC_MINT,
        TOKEN_PROGRAM_ID,
        ASSOCIATED_TOKEN_PROGRAM_ID,
      ),
    };
  }

  return Object.freeze({
    async inspectStatus() {
      const [programInfo, configAddress] = await Promise.all([
        connection.getAccountInfo(PROGRAM_ID, 'confirmed'),
        getConfigAddress(),
      ]);
      const configInfo = programInfo?.executable
        ? await connection.getAccountInfo(configAddress, 'confirmed')
        : null;
      const configInitialized = Boolean(
        configInfo
        && configInfo.owner.equals(PROGRAM_ID)
        && configInfo.data.length === 137,
      );
      return {
        deployed: Boolean(programInfo?.executable),
        configInitialized,
        configAddress,
      };
    },

    async listOrders() {
      await requireDeployedProgram();
      const client = requireProgram();
      const accounts = await client.account.order.all();
      return accounts
        .filter(({ account }) => (
          account.buyer.equals(anchorWallet.publicKey)
          || account.merchant.equals(anchorWallet.publicKey)
        ))
        .map(({ publicKey, account }) => {
          const orderIdBytes = Uint8Array.from(account.orderId);
          const orderId = Array.from(orderIdBytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
          const state = Object.keys(account.state || {})[0] || 'unknown';
          return {
            address: publicKey,
            orderId,
            orderIdBytes,
            buyer: account.buyer,
            merchant: account.merchant,
            feeRecipient: account.feeRecipient,
            amount: BigInt(account.amount.toString()),
            fee: BigInt(account.fee.toString()),
            proofExpiresAt: Number(account.proofExpiresAt.toString()),
            refundAfter: Number(account.refundAfter.toString()),
            state,
          };
        })
        .sort((left, right) => Number(right.proofExpiresAt - left.proofExpiresAt));
    },

    async getUsdcBalance(owner) {
      const address = await getAssociatedAddress(owner);
      const accountInfo = await connection.getAccountInfo(address, 'confirmed');
      if (!accountInfo) return 0n;
      const balance = await connection.getTokenAccountBalance(address, 'confirmed');
      return BigInt(balance.value.amount);
    },

    async initializeConfig(arbiterAddresses) {
      await requireDeployedProgram();
      if (!anchorWallet?.publicKey?.equals(DEPLOY_AUTHORITY)) {
        throw new Error(`Only the configured deployment authority (${DEPLOY_AUTHORITY.toBase58()}) can initialize escrow configuration.`);
      }
      if (!Array.isArray(arbiterAddresses) || arbiterAddresses.length !== 3) {
        throw new Error('Exactly three distinct public arbiter addresses are required.');
      }
      const arbiters = arbiterAddresses.map((address) => new PublicKey(address));
      if (new Set(arbiters.map((address) => address.toBase58())).size !== 3) {
        throw new Error('Each of the three arbiter addresses must be different.');
      }

      const client = requireProgram();
      const config = await getConfigAddress();
      const signature = await client.methods
        .initializeConfig(arbiters)
        .accountsStrict({
          config,
          authority: anchorWallet.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .rpc({ commitment: 'confirmed' });
      return { signature, config };
    },

    async createOrder({
      buyerAddress,
      feeRecipientAddress,
      amountBaseUnits,
      feeBaseUnits,
    }) {
      await requireDeployedProgram();
      const client = requireProgram();
      const buyer = new PublicKey(buyerAddress);
      const feeRecipient = new PublicKey(feeRecipientAddress);
      const merchant = anchorWallet.publicKey;
      const amount = BigInt(amountBaseUnits);
      const fee = BigInt(feeBaseUnits);
      if (buyer.equals(merchant) || feeRecipient.equals(buyer) || feeRecipient.equals(merchant)) {
        throw new Error('Buyer, merchant, and fee recipient must be three different addresses.');
      }
      if (amount <= 0n || amount > MAX_AMOUNT || fee < 0n || fee > amount) {
        throw new Error('Order amount or fee is outside the program limits.');
      }

      const config = await getConfigAddress();
      await client.account.config.fetch(config);

      const { bytes: orderIdBytes, hex: orderId } = createOrderId();
      const now = Math.floor(Date.now() / 1000);
      const proofExpiresAt = now + RECEIPT_WINDOW_SECONDS;
      const refundAfter = proofExpiresAt + REFUND_WINDOW_SECONDS;
      const receipt = createDeliveryReceiptMessage({
        orderId,
        buyerAddress: buyer.toBase58(),
        merchantAddress: merchant.toBase58(),
        amountBaseUnits: amount,
        expiresAt: proofExpiresAt,
      });
      if (!globalThis.crypto?.subtle) {
        throw new Error('Secure SHA-256 support is unavailable in this browser context.');
      }
      const proofCommitment = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', receipt));
      const order = deriveOrderAddress(orderIdBytes);

      const signature = await client.methods
        .initializeOrder(
          Array.from(orderIdBytes),
          new BN(amount.toString()),
          new BN(fee.toString()),
          new BN(proofExpiresAt),
          new BN(refundAfter),
          Array.from(proofCommitment),
        )
        .accountsStrict({
          config,
          order,
          buyer,
          feeRecipient,
          mint: USDC_MINT,
          merchant,
          systemProgram: SystemProgram.programId,
        })
        .rpc({ commitment: 'confirmed' });
      return { signature, order, orderId };
    },

    async fundOrder(order) {
      await requireDeployedProgram();
      const client = requireProgram();
      if (!order.buyer.equals(anchorWallet.publicKey)) {
        throw new Error('Only the buyer recorded in this on-chain order can fund it.');
      }
      const buyerTokenAccount = await getAssociatedAddress(anchorWallet.publicKey);
      const buyerTokenAccountInfo = await connection.getAccountInfo(buyerTokenAccount, 'confirmed');
      if (!buyerTokenAccountInfo) {
        throw new Error('The connected wallet has no Devnet USDC token account. Fund it with Devnet USDC before continuing.');
      }
      const balance = await connection.getTokenAccountBalance(buyerTokenAccount, 'confirmed');
      const requiredAmount = order.amount + order.fee;
      if (BigInt(balance.value.amount) < requiredAmount) {
        throw new Error(`Insufficient Devnet USDC. This order requires ${formatUsdc(requiredAmount)} USDC.`);
      }

      const vault = createAssociatedAccountInstruction(anchorWallet.publicKey, order.address, true);
      const fundInstruction = await client.methods
        .fund()
        .accountsStrict({
          order: order.address,
          buyer: anchorWallet.publicKey,
          mint: USDC_MINT,
          buyerTokenAccount,
          vault: vault.address,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .instruction();
      const transaction = new Transaction().add(vault.instruction, fundInstruction);
      const signature = await provider.sendAndConfirm(transaction, [], { commitment: 'confirmed' });
      return { signature };
    },

    async releaseWithReceipt(order) {
      await requireDeployedProgram();
      const client = requireProgram();
      if (!order.buyer.equals(anchorWallet.publicKey)) {
        throw new Error('Only the buyer recorded in this on-chain order can sign its delivery receipt.');
      }
      const receipt = {
        orderId: order.orderId,
        buyerAddress: order.buyer.toBase58(),
        merchantAddress: order.merchant.toBase58(),
        amountBaseUnits: order.amount,
        expiresAt: order.proofExpiresAt,
      };
      const { message, signature: buyerSignature } = await signDeliveryReceipt(messageWallet, receipt);
      const [merchantTokenAccount, merchantAtaInstruction] = (() => {
        const result = createAssociatedAccountInstruction(anchorWallet.publicKey, order.merchant);
        return [result.address, result.instruction];
      })();
      const [feeTokenAccount, feeAtaInstruction] = (() => {
        const result = createAssociatedAccountInstruction(anchorWallet.publicKey, order.feeRecipient);
        return [result.address, result.instruction];
      })();
      const releaseInstruction = await client.methods
        .releaseWithReceipt(Array.from(message))
        .accountsStrict({
          order: order.address,
          buyer: anchorWallet.publicKey,
          merchant: order.merchant,
          feeRecipient: order.feeRecipient,
          mint: USDC_MINT,
          instructions: SYSVAR_INSTRUCTIONS_PUBKEY,
          vault: await getAssociatedAddress(order.address, true),
          merchantTokenAccount,
          feeTokenAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .instruction();
      const ed25519Instruction = Ed25519Program.createInstructionWithPublicKey({
        publicKey: order.buyer.toBytes(),
        message,
        signature: buyerSignature,
      });
      const transaction = new Transaction().add(
        merchantAtaInstruction,
        feeAtaInstruction,
        ed25519Instruction,
        releaseInstruction,
      );
      const txSignature = await provider.sendAndConfirm(transaction, [], { commitment: 'confirmed' });
      return { signature: txSignature };
    },

    async openDispute(order) {
      await requireDeployedProgram();
      const client = requireProgram();
      if (!order.buyer.equals(anchorWallet.publicKey) && !order.merchant.equals(anchorWallet.publicKey)) {
        throw new Error('Only the buyer or merchant recorded in this on-chain order can open a dispute.');
      }
      const signature = await client.methods
        .openDispute()
        .accountsStrict({
          order: order.address,
          caller: anchorWallet.publicKey,
        })
        .rpc({ commitment: 'confirmed' });
      return { signature };
    },

    async refundExpired(order) {
      await requireDeployedProgram();
      const client = requireProgram();
      const buyerTokenAccount = await getAssociatedAddress(order.buyer);
      const vaultAddress = await getAssociatedAddress(order.address, true);
      const buyerAta = createAssociatedAccountInstruction(anchorWallet.publicKey, order.buyer);
      const refundInstruction = await client.methods
        .refundExpired()
        .accountsStrict({
          order: order.address,
          buyer: order.buyer,
          mint: USDC_MINT,
          vault: vaultAddress,
          buyerTokenAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .instruction();
      const transaction = new Transaction().add(buyerAta.instruction, refundInstruction);
      const signature = await provider.sendAndConfirm(transaction, [], { commitment: 'confirmed' });
      return { signature };
    },
  });
}
