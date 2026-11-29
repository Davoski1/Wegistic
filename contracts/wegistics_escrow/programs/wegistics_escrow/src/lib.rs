use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, TransferChecked};
use solana_instructions_sysvar::{
    load_current_index_checked, load_instruction_at_checked, ID as INSTRUCTIONS_SYSVAR_ID,
};
use solana_sha256_hasher::hash;

declare_id!("Hb3nnddWaVAnNF8PPN3xsSNTN8pn9nS9qURg3qMsqU2e");

const ORDER_SEED: &[u8] = b"wegistics-order-v1";
const CONFIG_SEED: &[u8] = b"wegistics-config-v1";
const ORDER_ID_LEN: usize = 32;
const ARBITER_COUNT: usize = 3;
const ARBITER_THRESHOLD: usize = 2;
const MAX_AMOUNT: u64 = 9_000_000_000_000_000;
const ED25519_OFFSETS_LEN: usize = 16;
const ED25519_SIGNATURE_LEN: usize = 64;
const ED25519_PUBLIC_KEY_LEN: usize = 32;
const DEPLOY_AUTHORITY: Pubkey = pubkey!("6o124JxczQ5iQ6hSMeqbYmV71Wg5pd2mLWZPPBCEt2FP");
const DEVNET_USDC_MINT: Pubkey = pubkey!("4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU");
const ED25519_PROGRAM_ID: Pubkey = pubkey!("Ed25519SigVerify111111111111111111111111111");

#[program]
pub mod wegistics_escrow {
    use super::*;

    pub fn initialize_config(
        ctx: Context<InitializeConfig>,
        arbiters: [Pubkey; ARBITER_COUNT],
    ) -> Result<()> {
        validate_arbiters(&arbiters)?;
        let config = &mut ctx.accounts.config;
        config.authority = ctx.accounts.authority.key();
        config.arbiters = arbiters;
        config.bump = ctx.bumps.config;
        Ok(())
    }

    pub fn initialize_order(
        ctx: Context<InitializeOrder>,
        order_id: [u8; ORDER_ID_LEN],
        amount: u64,
        fee: u64,
        proof_expires_at: i64,
        refund_after: i64,
        proof_commitment: [u8; 32],
    ) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(
            amount > 0 && amount <= MAX_AMOUNT,
            EscrowError::InvalidAmount
        );
        require!(fee <= amount, EscrowError::InvalidFee);
        require!(proof_expires_at > now, EscrowError::InvalidDeadline);
        require!(
            refund_after >= proof_expires_at,
            EscrowError::InvalidDeadline
        );
        require!(
            ctx.accounts.buyer.key() != ctx.accounts.merchant.key(),
            EscrowError::InvalidParty
        );
        require!(
            ctx.accounts.fee_recipient.key() != ctx.accounts.buyer.key()
                && ctx.accounts.fee_recipient.key() != ctx.accounts.merchant.key(),
            EscrowError::InvalidParty
        );
        let expected = canonical_receipt(
            &order_id,
            &ctx.accounts.buyer.key(),
            &ctx.accounts.merchant.key(),
            amount,
            proof_expires_at,
        );
        require!(
            hash(expected.as_bytes()).to_bytes() == proof_commitment,
            EscrowError::InvalidProofCommitment
        );

        let order = &mut ctx.accounts.order;
        order.order_id = order_id;
        order.buyer = ctx.accounts.buyer.key();
        order.merchant = ctx.accounts.merchant.key();
        order.fee_recipient = ctx.accounts.fee_recipient.key();
        order.mint = ctx.accounts.mint.key();
        order.amount = amount;
        order.fee = fee;
        order.proof_expires_at = proof_expires_at;
        order.refund_after = refund_after;
        order.proof_commitment = proof_commitment;
        order.arbiters = ctx.accounts.config.arbiters;
        order.state = OrderState::AwaitingFunding;
        order.bump = ctx.bumps.order;

        emit!(OrderCreated {
            order_id,
            buyer: order.buyer,
            merchant: order.merchant,
            mint: order.mint,
            amount,
            fee,
            proof_expires_at,
            refund_after,
        });
        Ok(())
    }

    pub fn fund(ctx: Context<FundOrder>) -> Result<()> {
        require!(
            ctx.accounts.order.state == OrderState::AwaitingFunding,
            EscrowError::InvalidState
        );
        let total = ctx
            .accounts
            .order
            .amount
            .checked_add(ctx.accounts.order.fee)
            .ok_or(EscrowError::ArithmeticOverflow)?;
        token::transfer_checked(
            CpiContext::new(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    from: ctx.accounts.buyer_token_account.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.vault.to_account_info(),
                    authority: ctx.accounts.buyer.to_account_info(),
                },
            ),
            total,
            ctx.accounts.mint.decimals,
        )?;

        ctx.accounts.order.state = OrderState::Funded;
        emit!(OrderFunded {
            order_id: ctx.accounts.order.order_id,
            amount: total
        });
        Ok(())
    }

    pub fn release_with_receipt(ctx: Context<ReleaseOrder>, receipt: Vec<u8>) -> Result<()> {
        let order = &ctx.accounts.order;
        require!(order.state == OrderState::Funded, EscrowError::InvalidState);
        require!(
            Clock::get()?.unix_timestamp <= order.proof_expires_at,
            EscrowError::ProofExpired
        );
        let expected = canonical_receipt(
            &order.order_id,
            &order.buyer,
            &order.merchant,
            order.amount,
            order.proof_expires_at,
        );
        require!(receipt == expected.as_bytes(), EscrowError::InvalidReceipt);
        require!(
            hash(&receipt).to_bytes() == order.proof_commitment,
            EscrowError::InvalidReceipt
        );
        verify_receipt_signature(
            &ctx.accounts.instructions.to_account_info(),
            &order.buyer,
            &receipt,
        )?;

        let order_id = order.order_id;
        let amount = order.amount;
        let fee = order.fee;
        let bump = [order.bump];
        let signer_seeds: &[&[u8]] = &[ORDER_SEED, order_id.as_ref(), &bump];
        let signer = &[signer_seeds];
        payout(
            &ctx.accounts.token_program,
            &ctx.accounts.mint,
            &ctx.accounts.vault,
            &ctx.accounts.merchant_token_account,
            &ctx.accounts.fee_token_account,
            &ctx.accounts.order,
            amount,
            fee,
            signer,
        )?;
        ctx.accounts.order.state = OrderState::Released;
        emit!(OrderReleased {
            order_id,
            amount,
            fee
        });
        Ok(())
    }

    pub fn open_dispute(ctx: Context<OpenDispute>) -> Result<()> {
        let order = &mut ctx.accounts.order;
        require!(order.state == OrderState::Funded, EscrowError::InvalidState);
        let caller = ctx.accounts.caller.key();
        require!(
            caller == order.buyer || caller == order.merchant,
            EscrowError::Unauthorized
        );
        require!(
            Clock::get()?.unix_timestamp <= order.refund_after,
            EscrowError::DisputeWindowClosed
        );
        order.state = OrderState::Disputed;
        emit!(DisputeOpened {
            order_id: order.order_id,
            opened_by: caller
        });
        Ok(())
    }

    pub fn resolve_dispute(ctx: Context<ResolveDispute>, outcome: DisputeOutcome) -> Result<()> {
        let order = &ctx.accounts.order;
        require!(
            order.state == OrderState::Disputed,
            EscrowError::InvalidState
        );
        let provided = [
            ctx.accounts.arbiter_one.to_account_info(),
            ctx.accounts.arbiter_two.to_account_info(),
            ctx.accounts.arbiter_three.to_account_info(),
        ];
        let mut approvals = 0usize;
        for (index, account) in provided.iter().enumerate() {
            if account.is_signer && order.arbiters.contains(account.key) {
                let duplicate = provided[..index]
                    .iter()
                    .any(|prior| prior.is_signer && prior.key == account.key);
                if !duplicate {
                    approvals += 1;
                }
            }
        }
        require!(
            approvals >= ARBITER_THRESHOLD,
            EscrowError::MultisigThresholdNotMet
        );

        let order_id = order.order_id;
        let order_amount = order.amount;
        let fee = order.fee;
        let bump = [order.bump];
        let signer_seeds: &[&[u8]] = &[ORDER_SEED, order_id.as_ref(), &bump];
        let signer = &[signer_seeds];
        match outcome {
            DisputeOutcome::Release => {
                payout(
                    &ctx.accounts.token_program,
                    &ctx.accounts.mint,
                    &ctx.accounts.vault,
                    &ctx.accounts.merchant_token_account,
                    &ctx.accounts.fee_token_account,
                    &ctx.accounts.order,
                    order_amount,
                    fee,
                    signer,
                )?;
                ctx.accounts.order.state = OrderState::Released;
            }
            DisputeOutcome::Refund => {
                let total = order_amount
                    .checked_add(fee)
                    .ok_or(EscrowError::ArithmeticOverflow)?;
                transfer_from_vault(
                    &ctx.accounts.token_program,
                    &ctx.accounts.mint,
                    &ctx.accounts.vault,
                    &ctx.accounts.buyer_token_account,
                    &ctx.accounts.order,
                    total,
                    signer,
                )?;
                ctx.accounts.order.state = OrderState::Refunded;
            }
        }
        emit!(DisputeResolved { order_id, outcome });
        Ok(())
    }

    pub fn refund_expired(ctx: Context<RefundExpired>) -> Result<()> {
        let order = &ctx.accounts.order;
        require!(order.state == OrderState::Funded, EscrowError::InvalidState);
        require!(
            Clock::get()?.unix_timestamp > order.refund_after,
            EscrowError::RefundNotAvailable
        );
        let total = order
            .amount
            .checked_add(order.fee)
            .ok_or(EscrowError::ArithmeticOverflow)?;
        let order_id = order.order_id;
        let bump = [order.bump];
        let signer_seeds: &[&[u8]] = &[ORDER_SEED, order_id.as_ref(), &bump];
        let signer = &[signer_seeds];
        transfer_from_vault(
            &ctx.accounts.token_program,
            &ctx.accounts.mint,
            &ctx.accounts.vault,
            &ctx.accounts.buyer_token_account,
            &ctx.accounts.order,
            total,
            signer,
        )?;
        ctx.accounts.order.state = OrderState::Refunded;
        emit!(OrderRefunded {
            order_id,
            amount: total
        });
        Ok(())
    }
}

fn canonical_receipt(
    order_id: &[u8; ORDER_ID_LEN],
    buyer: &Pubkey,
    merchant: &Pubkey,
    amount: u64,
    expires_at: i64,
) -> String {
    let order_id_hex = order_id
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect::<String>();
    format!(
        "wegistics:delivery-receipt:v1\n{order_id_hex}\n{buyer}\n{merchant}\n{amount}\n{expires_at}"
    )
}

fn validate_arbiters(arbiters: &[Pubkey; ARBITER_COUNT]) -> Result<()> {
    require!(
        arbiters[0] != arbiters[1] && arbiters[0] != arbiters[2] && arbiters[1] != arbiters[2],
        EscrowError::DuplicateArbiter
    );
    require!(
        !arbiters.contains(&Pubkey::default()),
        EscrowError::InvalidArbiter
    );
    Ok(())
}

fn verify_receipt_signature(
    instructions: &AccountInfo,
    buyer: &Pubkey,
    message: &[u8],
) -> Result<()> {
    let current_index = load_current_index_checked(instructions)
        .map_err(|_| error!(EscrowError::InvalidReceipt))?;
    require!(current_index > 0, EscrowError::InvalidReceipt);
    let verification = load_instruction_at_checked((current_index - 1) as usize, instructions)
        .map_err(|_| error!(EscrowError::InvalidReceipt))?;

    require!(
        verification.program_id == ED25519_PROGRAM_ID,
        EscrowError::InvalidReceipt
    );
    require!(
        verification.data.len() >= ED25519_OFFSETS_LEN
            && verification.data[0] == 1
            && verification.data[1] == 0,
        EscrowError::InvalidReceipt
    );

    let signature_offset = read_instruction_u16(&verification.data, 2)? as usize;
    let signature_instruction_index = read_instruction_u16(&verification.data, 4)?;
    let public_key_offset = read_instruction_u16(&verification.data, 6)? as usize;
    let public_key_instruction_index = read_instruction_u16(&verification.data, 8)?;
    let message_offset = read_instruction_u16(&verification.data, 10)? as usize;
    let message_size = read_instruction_u16(&verification.data, 12)? as usize;
    let message_instruction_index = read_instruction_u16(&verification.data, 14)?;

    require!(
        signature_instruction_index == u16::MAX
            && public_key_instruction_index == u16::MAX
            && message_instruction_index == u16::MAX
            && message_size == message.len(),
        EscrowError::InvalidReceipt
    );

    let signature_end = signature_offset
        .checked_add(ED25519_SIGNATURE_LEN)
        .ok_or_else(|| error!(EscrowError::InvalidReceipt))?;
    let public_key_end = public_key_offset
        .checked_add(ED25519_PUBLIC_KEY_LEN)
        .ok_or_else(|| error!(EscrowError::InvalidReceipt))?;
    let message_end = message_offset
        .checked_add(message_size)
        .ok_or_else(|| error!(EscrowError::InvalidReceipt))?;

    require!(
        verification
            .data
            .get(signature_offset..signature_end)
            .is_some()
            && verification.data.get(public_key_offset..public_key_end) == Some(buyer.as_ref())
            && verification.data.get(message_offset..message_end) == Some(message),
        EscrowError::InvalidReceipt
    );
    Ok(())
}

fn read_instruction_u16(data: &[u8], offset: usize) -> Result<u16> {
    let end = offset
        .checked_add(2)
        .ok_or_else(|| error!(EscrowError::InvalidReceipt))?;
    let bytes = data
        .get(offset..end)
        .ok_or_else(|| error!(EscrowError::InvalidReceipt))?;
    Ok(u16::from_le_bytes([bytes[0], bytes[1]]))
}

fn payout<'info>(
    token_program: &Program<'info, Token>,
    mint: &Account<'info, Mint>,
    vault: &Account<'info, TokenAccount>,
    merchant_token_account: &Account<'info, TokenAccount>,
    fee_token_account: &Account<'info, TokenAccount>,
    order: &Account<'info, Order>,
    amount: u64,
    fee: u64,
    signer: &[&[&[u8]]],
) -> Result<()> {
    transfer_from_vault(
        token_program,
        mint,
        vault,
        merchant_token_account,
        order,
        amount,
        signer,
    )?;
    if fee > 0 {
        transfer_from_vault(
            token_program,
            mint,
            vault,
            fee_token_account,
            order,
            fee,
            signer,
        )?;
    }
    Ok(())
}

fn transfer_from_vault<'info>(
    token_program: &Program<'info, Token>,
    mint: &Account<'info, Mint>,
    vault: &Account<'info, TokenAccount>,
    destination: &Account<'info, TokenAccount>,
    order: &Account<'info, Order>,
    amount: u64,
    signer: &[&[&[u8]]],
) -> Result<()> {
    token::transfer_checked(
        CpiContext::new_with_signer(
            token_program.key(),
            TransferChecked {
                from: vault.to_account_info(),
                mint: mint.to_account_info(),
                to: destination.to_account_info(),
                authority: order.to_account_info(),
            },
            signer,
        ),
        amount,
        mint.decimals,
    )
}

#[derive(Accounts)]
pub struct InitializeConfig<'info> {
    #[account(
        init,
        payer = authority,
        space = 8 + Config::INIT_SPACE,
        seeds = [CONFIG_SEED],
        bump
    )]
    pub config: Account<'info, Config>,
    #[account(mut, address = DEPLOY_AUTHORITY)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(order_id: [u8; ORDER_ID_LEN])]
pub struct InitializeOrder<'info> {
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        init,
        payer = merchant,
        space = 8 + Order::INIT_SPACE,
        seeds = [ORDER_SEED, order_id.as_ref()],
        bump
    )]
    pub order: Account<'info, Order>,
    /// CHECK: The buyer key is immutable order data; the buyer signs the funding instruction.
    pub buyer: UncheckedAccount<'info>,
    /// CHECK: The fee recipient key is immutable and payout token-account ownership is checked.
    pub fee_recipient: UncheckedAccount<'info>,
    #[account(address = DEVNET_USDC_MINT)]
    pub mint: Account<'info, Mint>,
    #[account(mut)]
    pub merchant: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct FundOrder<'info> {
    #[account(mut, has_one = buyer, has_one = mint, seeds = [ORDER_SEED, order.order_id.as_ref()], bump = order.bump)]
    pub order: Account<'info, Order>,
    pub buyer: Signer<'info>,
    #[account(address = DEVNET_USDC_MINT)]
    pub mint: Account<'info, Mint>,
    #[account(mut, associated_token::mint = mint, associated_token::authority = buyer)]
    pub buyer_token_account: Account<'info, TokenAccount>,
    #[account(mut, associated_token::mint = mint, associated_token::authority = order)]
    pub vault: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct ReleaseOrder<'info> {
    #[account(mut, has_one = buyer, has_one = merchant, has_one = fee_recipient, has_one = mint,
        seeds = [ORDER_SEED, order.order_id.as_ref()], bump = order.bump)]
    pub order: Account<'info, Order>,
    pub buyer: Signer<'info>,
    /// CHECK: Key and associated-token-account authority are constrained to the order merchant.
    #[account(address = order.merchant)]
    pub merchant: UncheckedAccount<'info>,
    /// CHECK: Key and associated-token-account authority are constrained to the order fee recipient.
    #[account(address = order.fee_recipient)]
    pub fee_recipient: UncheckedAccount<'info>,
    #[account(address = DEVNET_USDC_MINT)]
    pub mint: Account<'info, Mint>,
    /// CHECK: The address is constrained to Solana's instructions sysvar.
    #[account(address = INSTRUCTIONS_SYSVAR_ID)]
    pub instructions: UncheckedAccount<'info>,
    #[account(mut, associated_token::mint = mint, associated_token::authority = order)]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut, associated_token::mint = mint, associated_token::authority = merchant)]
    pub merchant_token_account: Account<'info, TokenAccount>,
    #[account(mut, associated_token::mint = mint, associated_token::authority = fee_recipient)]
    pub fee_token_account: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct OpenDispute<'info> {
    #[account(mut, seeds = [ORDER_SEED, order.order_id.as_ref()], bump = order.bump)]
    pub order: Account<'info, Order>,
    pub caller: Signer<'info>,
}

#[derive(Accounts)]
pub struct ResolveDispute<'info> {
    #[account(mut, has_one = mint, seeds = [ORDER_SEED, order.order_id.as_ref()], bump = order.bump)]
    pub order: Account<'info, Order>,
    #[account(address = DEVNET_USDC_MINT)]
    pub mint: Account<'info, Mint>,
    /// CHECK: Signer status and membership in the order's arbiter set are verified in the handler.
    pub arbiter_one: UncheckedAccount<'info>,
    /// CHECK: Signer status and membership in the order's arbiter set are verified in the handler.
    pub arbiter_two: UncheckedAccount<'info>,
    /// CHECK: Signer status and membership in the order's arbiter set are verified in the handler.
    pub arbiter_three: UncheckedAccount<'info>,
    /// CHECK: Address and associated token-account authority are constrained to the order buyer.
    #[account(address = order.buyer)]
    pub buyer: UncheckedAccount<'info>,
    /// CHECK: Address and associated token-account authority are constrained to the order merchant.
    #[account(address = order.merchant)]
    pub merchant: UncheckedAccount<'info>,
    /// CHECK: Address and associated token-account authority are constrained to the order fee recipient.
    #[account(address = order.fee_recipient)]
    pub fee_recipient: UncheckedAccount<'info>,
    #[account(mut, associated_token::mint = mint, associated_token::authority = order)]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut, associated_token::mint = mint, associated_token::authority = buyer)]
    pub buyer_token_account: Account<'info, TokenAccount>,
    #[account(mut, associated_token::mint = mint, associated_token::authority = merchant)]
    pub merchant_token_account: Account<'info, TokenAccount>,
    #[account(mut, associated_token::mint = mint, associated_token::authority = fee_recipient)]
    pub fee_token_account: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct RefundExpired<'info> {
    #[account(mut, has_one = buyer, has_one = mint, seeds = [ORDER_SEED, order.order_id.as_ref()], bump = order.bump)]
    pub order: Account<'info, Order>,
    /// CHECK: The buyer address is checked against immutable order data; expiry refund is permissionless.
    #[account(address = order.buyer)]
    pub buyer: UncheckedAccount<'info>,
    #[account(address = DEVNET_USDC_MINT)]
    pub mint: Account<'info, Mint>,
    #[account(mut, associated_token::mint = mint, associated_token::authority = order)]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut, associated_token::mint = mint, associated_token::authority = buyer)]
    pub buyer_token_account: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub authority: Pubkey,
    pub arbiters: [Pubkey; ARBITER_COUNT],
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Order {
    pub order_id: [u8; ORDER_ID_LEN],
    pub buyer: Pubkey,
    pub merchant: Pubkey,
    pub fee_recipient: Pubkey,
    pub mint: Pubkey,
    pub amount: u64,
    pub fee: u64,
    pub proof_expires_at: i64,
    pub refund_after: i64,
    pub proof_commitment: [u8; 32],
    pub arbiters: [Pubkey; ARBITER_COUNT],
    pub state: OrderState,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace)]
pub enum OrderState {
    AwaitingFunding,
    Funded,
    Disputed,
    Released,
    Refunded,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq)]
pub enum DisputeOutcome {
    Release,
    Refund,
}

#[event]
pub struct OrderCreated {
    pub order_id: [u8; ORDER_ID_LEN],
    pub buyer: Pubkey,
    pub merchant: Pubkey,
    pub mint: Pubkey,
    pub amount: u64,
    pub fee: u64,
    pub proof_expires_at: i64,
    pub refund_after: i64,
}

#[event]
pub struct OrderFunded {
    pub order_id: [u8; ORDER_ID_LEN],
    pub amount: u64,
}

#[event]
pub struct OrderReleased {
    pub order_id: [u8; ORDER_ID_LEN],
    pub amount: u64,
    pub fee: u64,
}

#[event]
pub struct DisputeOpened {
    pub order_id: [u8; ORDER_ID_LEN],
    pub opened_by: Pubkey,
}

#[event]
pub struct DisputeResolved {
    pub order_id: [u8; ORDER_ID_LEN],
    pub outcome: DisputeOutcome,
}

#[event]
pub struct OrderRefunded {
    pub order_id: [u8; ORDER_ID_LEN],
    pub amount: u64,
}

#[error_code]
pub enum EscrowError {
    #[msg("Amount must be positive and within the supported bound.")]
    InvalidAmount,
    #[msg("Fee must not exceed the escrow amount.")]
    InvalidFee,
    #[msg("Expiry or refund deadline is invalid.")]
    InvalidDeadline,
    #[msg("Buyer, merchant, and fee recipient must be valid distinct parties.")]
    InvalidParty,
    #[msg("Arbiter keys must be distinct.")]
    DuplicateArbiter,
    #[msg("Arbiter key cannot be the default address.")]
    InvalidArbiter,
    #[msg("Proof commitment does not match the canonical order receipt.")]
    InvalidProofCommitment,
    #[msg("Order is not in the required state for this action.")]
    InvalidState,
    #[msg("Signer is not authorized for this action.")]
    Unauthorized,
    #[msg("Arithmetic overflow.")]
    ArithmeticOverflow,
    #[msg("The delivery receipt is invalid.")]
    InvalidReceipt,
    #[msg("The proof has expired.")]
    ProofExpired,
    #[msg("The dispute window is closed.")]
    DisputeWindowClosed,
    #[msg("The 2-of-3 arbiter threshold was not met.")]
    MultisigThresholdNotMet,
    #[msg("The refund deadline has not passed.")]
    RefundNotAvailable,
}
