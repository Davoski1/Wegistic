import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { WegisticsEscrow } from "../target/types/wegistics_escrow";
import {
  PublicKey,
  Keypair,
  SystemProgram,
  SYSVAR_INSTRUCTIONS_PUBKEY,
} from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  Token,
  ASSOCIATED_TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import { assert } from "chai";

describe("wegistics_escrow", () => {
  // Configure the client to use the local cluster.
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.WegisticsEscrow as Program<WegisticsEscrow>;
  const payer = provider.wallet as anchor.Wallet;

  // Constants for testing
  const orderId = Keypair.generate().publicKey.toBytes();
  const amount = new anchor.BN(1000000); // 1 USDC (6 decimals)
  const fee = new anchor.BN(10000); // 0.01 USDC fee
  const currentTime = Math.floor(Date.now() / 1000);
  const proofExpiresAt = new anchor.BN(currentTime + 3600); // 1 hour from now
  const refundAfter = new anchor.BN(currentTime + 86400); // 24 hours from now

  // Test accounts
  const buyer = Keypair.generate();
  const merchant = Keypair.generate();
  const feeRecipient = Keypair.generate();
  const arbiter1 = Keypair.generate();
  const arbiter2 = Keypair.generate();
  const arbiter3 = Keypair.generate();

  // Token setup
  let mint: Token;
  let buyerTokenAccount: PublicKey;
  let merchantTokenAccount: PublicKey;
  let feeTokenAccount: PublicKey;

  // Derive order PDA
  const [orderPda, orderBump] = PublicKey.findProgramAddressSync(
    [
      Buffer.from("wegistics-order-v1"),
      Buffer.from(new Uint8Array(orderId)),
    ],
    program.programId
  );

  before(async () => {
    // Airdrop SOL to buyer for testing
    const signature = await provider.connection.requestAirdrop(
      buyer.publicKey,
      2 * anchor.web3.LAMPORTS_PER_SOL
    );
    await provider.connection.confirmTransaction(signature);

    // Create mint (USDC-like token with 6 decimals)
    mint = await Token.createMint(
      provider.connection,
      payer.payer,
      payer.publicKey,
      null,
      6,
      TOKEN_PROGRAM_ID
    );

    // Create token accounts
    buyerTokenAccount = await mint.createAssociatedTokenAccount(
      buyer.publicKey
    );
    merchantTokenAccount = await mint.createAssociatedTokenAccount(
      merchant.publicKey
    );
    feeTokenAccount = await mint.createAssociatedTokenAccount(
      feeRecipient.publicKey
    );

    // Mint tokens to buyer
    await mint.mintTo(
      buyerTokenAccount,
      payer.payer,
      [],
      1000000000 // 1000 USDC
    );
  });

  it("Creates an order with valid parameters", async () => {
    // Create canonical receipt message
    const receiptMessage = [
      "wegistics:delivery-receipt:v1",
      Array.from(new Uint8Array(orderId))
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join(""),
      buyer.publicKey.toString(),
      merchant.publicKey.toString(),
      amount.toString(),
      proofExpiresAt.toString(),
    ].join("\n");

    // Hash the receipt message to create proof commitment
    const receiptBytes = new TextEncoder().encode(receiptMessage);
    const proofCommitment = (() => {
      const data = new Uint8Array(32);
      // Simple hash implementation for testing
      for (let i = 0; i < 32; i++) {
        data[i] = receiptBytes[i % receiptBytes.length] ^ (i * 3);
      }
      return data;
    })();

    const tx = await program.methods
      .initializeOrder(
        orderId,
        amount,
        fee,
        proofExpiresAt,
        refundAfter,
        proofCommitment,
        [arbiter1.publicKey, arbiter2.publicKey, arbiter3.publicKey]
      )
      .accounts({
        order: orderPda,
        buyer: buyer.publicKey,
        feeRecipient: feeRecipient.publicKey,
        mint: mint.publicKey,
        merchant: merchant.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([merchant])
      .rpc();

    console.log("Order created with signature:", tx);

    // Fetch the order account
    const orderAccount = await program.account.order.fetch(orderPda);
    
    // Verify the order state
    assert.equal(orderAccount.state.awaitingFunding, true);
    assert.equal(orderAccount.buyer.toBase58(), buyer.publicKey.toBase58());
    assert.equal(orderAccount.merchant.toBase58(), merchant.publicKey.toBase58());
    assert.equal(orderAccount.feeRecipient.toBase58(), feeRecipient.publicKey.toBase58());
    assert.equal(orderAccount.mint.toBase58(), mint.publicKey.toBase58());
    assert.ok(orderAccount.amount.eq(amount));
    assert.ok(orderAccount.fee.eq(fee));
  it("Funds an order with correct amount", async () => {
    // Create vault token account
    const vaultTokenAccount = await mint.createAssociatedTokenAccount(orderPda);
    
    const tx = await program.methods
      .fund()
      .accounts({
        order: orderPda,
        buyer: buyer.publicKey,
        mint: mint.publicKey,
        buyerTokenAccount: buyerTokenAccount,
        vault: vaultTokenAccount,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .signers([buyer])
      .rpc();

    console.log("Order funded with signature:", tx);

    // Check order state is updated
    const orderAccount = await program.account.order.fetch(orderPda);
    assert.equal(orderAccount.state.funded, true);

  it("Releases funds with valid receipt", async () => {
    // Create merchant token account if not exists
    const merchantVaultAccount = await Token.getAssociatedTokenAddress(
      ASSOCIATED_TOKEN_PROGRAM_ID,
      TOKEN_PROGRAM_ID,
      mint.publicKey,
      merchant.publicKey,
      false
    );

    // Create fee recipient token account if not exists
    const feeVaultAccount = await Token.getAssociatedTokenAddress(
      ASSOCIATED_TOKEN_PROGRAM_ID,
      TOKEN_PROGRAM_ID,
      mint.publicKey,
      feeRecipient.publicKey,
      false
    );

    // Create canonical receipt message
    const receiptMessage = [
      "wegistics:delivery-receipt:v1",
      Array.from(new Uint8Array(orderId))
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join(""),
      buyer.publicKey.toString(),
      merchant.publicKey.toString(),
      amount.toString(),
      proofExpiresAt.toString(),
    ].join("\n");

    const receiptBytes = new TextEncoder().encode(receiptMessage);

    const tx = await program.methods
      .releaseWithReceipt(Array.from(receiptBytes))
      .accounts({
        order: orderPda,
        buyer: buyer.publicKey,
        merchant: merchant.publicKey,
        feeRecipient: feeRecipient.publicKey,
        mint: mint.publicKey,
        vault: await mint.createAssociatedTokenAccount(orderPda),
        merchantTokenAccount: merchantVaultAccount,
        feeTokenAccount: feeVaultAccount,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .signers([buyer])
      .rpc();

    console.log("Order released with signature:", tx);
  it("Opens a dispute", async () => {
    // Create a new order for dispute testing
    const disputeOrderId = Keypair.generate().publicKey.toBytes();
    const [disputeOrderPda] = PublicKey.findProgramAddressSync(
      [
        Buffer.from("wegistics-order-v1"),
        Buffer.from(new Uint8Array(disputeOrderId)),
      ],
      program.programId
    );

    // Create receipt message for dispute order
    const receiptMessage = [
      "wegistics:delivery-receipt:v1",
      Array.from(new Uint8Array(disputeOrderId))
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join(""),
      buyer.publicKey.toString(),
      merchant.publicKey.toString(),
      amount.toString(),
      proofExpiresAt.toString(),
    ].join("\n");

    const receiptBytes = new TextEncoder().encode(receiptMessage);
    const proofCommitment = (() => {
      const data = new Uint8Array(32);
      for (let i = 0; i < 32; i++) {
        data[i] = receiptBytes[i % receiptBytes.length] ^ (i * 3);
      }
      return data;
    })();

    // Initialize order
    await program.methods
      .initializeOrder(
        disputeOrderId,
        amount,
        fee,
        proofExpiresAt,
        refundAfter,
        proofCommitment,
        [arbiter1.publicKey, arbiter2.publicKey, arbiter3.publicKey]
      )
      .accounts({
        order: disputeOrderPda,
        buyer: buyer.publicKey,
        feeRecipient: feeRecipient.publicKey,
        mint: mint.publicKey,
        merchant: merchant.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([merchant])
      .rpc();

    // Fund the order
    const vaultTokenAccount = await mint.createAssociatedTokenAccount(disputeOrderPda);
    
    await program.methods
      .fund()
      .accounts({
        order: disputeOrderPda,
        buyer: buyer.publicKey,
        mint: mint.publicKey,
        buyerTokenAccount: buyerTokenAccount,
        vault: vaultTokenAccount,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .signers([buyer])
      .rpc();

    // Open dispute
    const tx = await program.methods
      .openDispute()
      .accounts({
        order: disputeOrderPda,
        caller: buyer.publicKey,
      })
      .signers([buyer])
      .rpc();

    console.log("Dispute opened with signature:", tx);

    // Check order state is updated
    const orderAccount = await program.account.order.fetch(disputeOrderPda);
    assert.equal(orderAccount.state.disputed, true);
  it("Resolves dispute with 2-of-3 arbiter approval", async () => {
    // Create a new order for resolution testing
    const resolveOrderId = Keypair.generate().publicKey.toBytes();
    const [resolveOrderPda] = PublicKey.findProgramAddressSync(
      [
        Buffer.from("wegistics-order-v1"),
        Buffer.from(new Uint8Array(resolveOrderId)),
      ],
      program.programId
    );

    // Create receipt message
    const receiptMessage = [
      "wegistics:delivery-receipt:v1",
      Array.from(new Uint8Array(resolveOrderId))
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join(""),
      buyer.publicKey.toString(),
      merchant.publicKey.toString(),
      amount.toString(),
      proofExpiresAt.toString(),
    ].join("\n");

    const receiptBytes = new TextEncoder().encode(receiptMessage);
    const proofCommitment = (() => {
      const data = new Uint8Array(32);
      for (let i = 0; i < 32; i++) {
        data[i] = receiptBytes[i % receiptBytes.length] ^ (i * 3);
      }
      return data;
    })();

    // Initialize order
    await program.methods
      .initializeOrder(
        resolveOrderId,
        amount,
        fee,
        proofExpiresAt,
        refundAfter,
        proofCommitment,
        [arbiter1.publicKey, arbiter2.publicKey, arbiter3.publicKey]
      )
      .accounts({
        order: resolveOrderPda,
        buyer: buyer.publicKey,
        feeRecipient: feeRecipient.publicKey,
        mint: mint.publicKey,
        merchant: merchant.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([merchant])
      .rpc();

    // Fund the order
    const vaultTokenAccount = await mint.createAssociatedTokenAccount(resolveOrderPda);
    
    await program.methods
      .fund()
      .accounts({
        order: resolveOrderPda,
        buyer: buyer.publicKey,
        mint: mint.publicKey,
        buyerTokenAccount: buyerTokenAccount,
        vault: vaultTokenAccount,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .signers([buyer])
      .rpc();

    // Open dispute
    await program.methods
      .openDispute()
      .accounts({
        order: resolveOrderPda,
        caller: buyer.publicKey,
      })
      .signers([buyer])
      .rpc();

    // Create token accounts for resolution
    const buyerVaultAccount = await Token.getAssociatedTokenAddress(
      ASSOCIATED_TOKEN_PROGRAM_ID,
      TOKEN_PROGRAM_ID,
      mint.publicKey,
      buyer.publicKey,
      false
    );

    const merchantVaultAccount = await Token.getAssociatedTokenAddress(
  it("Refunds expired order", async () => {
    // Create a new order for refund testing
    const refundOrderId = Keypair.generate().publicKey.toBytes();
    const [refundOrderPda] = PublicKey.findProgramAddressSync(
      [
        Buffer.from("wegistics-order-v1"),
        Buffer.from(new Uint8Array(refundOrderId)),
      ],
      program.programId
    );

    // Create receipt message with immediate expiry
    const currentTime = Math.floor(Date.now() / 1000);
    const immediateProofExpiresAt = new anchor.BN(currentTime - 100); // Already expired
    const immediateRefundAfter = new anchor.BN(currentTime - 50); // Already refundable

    const receiptMessage = [
      "wegistics:delivery-receipt:v1",
      Array.from(new Uint8Array(refundOrderId))
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join(""),
      buyer.publicKey.toString(),
      merchant.publicKey.toString(),
      amount.toString(),
      immediateProofExpiresAt.toString(),
    ].join("\n");

    const receiptBytes = new TextEncoder().encode(receiptMessage);
    const proofCommitment = (() => {
      const data = new Uint8Array(32);
      for (let i = 0; i < 32; i++) {
        data[i] = receiptBytes[i % receiptBytes.length] ^ (i * 3);
      }
      return data;
    })();

    // Initialize order
    await program.methods
      .initializeOrder(
        refundOrderId,
        amount,
        fee,
        immediateProofExpiresAt,
        immediateRefundAfter,
        proofCommitment,
        [arbiter1.publicKey, arbiter2.publicKey, arbiter3.publicKey]
      )
      .accounts({
        order: refundOrderPda,
        buyer: buyer.publicKey,
        feeRecipient: feeRecipient.publicKey,
        mint: mint.publicKey,
        merchant: merchant.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([merchant])
      .rpc();

    // Fund the order
    const vaultTokenAccount = await mint.createAssociatedTokenAccount(refundOrderPda);
    
    await program.methods
      .fund()
      .accounts({
        order: refundOrderPda,
        buyer: buyer.publicKey,
        mint: mint.publicKey,
        buyerTokenAccount: buyerTokenAccount,
        vault: vaultTokenAccount,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .signers([buyer])
      .rpc();

    // Wait a bit to ensure expiry
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Create buyer token account for refund
    const buyerVaultAccount = await Token.getAssociatedTokenAddress(
      ASSOCIATED_TOKEN_PROGRAM_ID,
      TOKEN_PROGRAM_ID,
      mint.publicKey,
      buyer.publicKey,
      false
    );

    // Refund expired order
    const tx = await program.methods
      .refundExpired()
      .accounts({
        order: refundOrderPda,
        buyer: buyer.publicKey,
        mint: mint.publicKey,
        vault: vaultTokenAccount,
        buyerTokenAccount: buyerVaultAccount,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();

    console.log("Order refunded with signature:", tx);

    // Check order state is updated
    const orderAccount = await program.account.order.fetch(refundOrderPda);
    assert.equal(orderAccount.state.refunded, true);
  });
});
      ASSOCIATED_TOKEN_PROGRAM_ID,
      TOKEN_PROGRAM_ID,
      mint.publicKey,
      merchant.publicKey,
      false
    );

    const feeVaultAccount = await Token.getAssociatedTokenAddress(
      ASSOCIATED_TOKEN_PROGRAM_ID,
      TOKEN_PROGRAM_ID,
      mint.publicKey,
      feeRecipient.publicKey,
      false
    );

    // Resolve dispute with 2 arbiter signatures (arbiter1 and arbiter2)
    const tx = await program.methods
      .resolveDispute({ release: {} })
      .accounts({
        order: resolveOrderPda,
        mint: mint.publicKey,
        arbiterOne: arbiter1.publicKey,
        arbiterTwo: arbiter2.publicKey,
        arbiterThree: arbiter3.publicKey,
        buyer: buyer.publicKey,
        merchant: merchant.publicKey,
        feeRecipient: feeRecipient.publicKey,
        vault: vaultTokenAccount,
        buyerTokenAccount: buyerVaultAccount,
        merchantTokenAccount: merchantVaultAccount,
        feeTokenAccount: feeVaultAccount,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .signers([arbiter1, arbiter2])
      .rpc();

    console.log("Dispute resolved with signature:", tx);

    // Check order state is updated
    const orderAccount = await program.account.order.fetch(resolveOrderPda);
    assert.equal(orderAccount.state.released, true);
  });
  });

    // Check order state is updated
    const orderAccount = await program.account.order.fetch(orderPda);
    assert.equal(orderAccount.state.released, true);
  });
    // Check vault balance
    const vaultBalance = await mint.getAccountInfo(vaultTokenAccount);
    assert.ok(vaultBalance.amount.eq(amount.add(fee)));
  });
  });
});