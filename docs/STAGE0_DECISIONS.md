# Stage 0 Decisions

**Status:** Prototype safety decisions; not a production approval  
**Date:** 2026-11-27

## Selected MVP direction

- **MVP chain target:** Solana Devnet. The user selected Solana to focus the MVP; the target is not connected for escrow yet.
- **Program direction:** A new Solana program (proposed Anchor) must own order state and token escrow via order-derived PDAs. The existing Soroban and XRPL Hook drafts are not part of this design.
- **Non-MVP chain:** XRPL is experimental and disabled. Unknown chain IDs are errors, never silently mapped to a default chain.
- **Proof candidate:** Buyer-signed order-bound delivery receipt. The canonical signed message contains a versioned domain separator, unique order ID, buyer, merchant, amount, and expiry. The Solana program must also require the buyer signer, validate the exact order PDA and terms, and atomically consume order state. Do not put secret preimages in QR codes or transactions.
- **Backend direction:** Node.js API with PostgreSQL and a database-backed outbox/reconciliation worker. No Redis is required for the initial foundation. API bearer tokens must be issued by a separately trusted identity provider; this repository does not yet verify wallet-login challenges.

The local helper in `web/src/services/proof.js` encodes/tests the candidate receipt message only. It is not a Solana program, wallet flow, QR scanner, signature verifier, or production proof implementation. Static QR secrecy alone is not a sufficient trust boundary; buyer signing and on-chain order state are required.

## Solana program requirements before implementation

- Use canonical order IDs as program-derived account seeds and reject duplicate initialization.
- Store buyer, merchant, token mint, escrow token account, amount, fee, commitment, expiry/dispute deadlines, and state in the order account.
- Require the buyer to authorize funding and normal release. Never put buyer keypairs in the app or backend.
- Validate positive bounded amounts, supported mint/token program, distinct/valid authorities, deadlines, account ownership, and arithmetic.
- Keep funded assets in a program-controlled PDA token account; use checked SPL Token transfers and correct PDA signer seeds.
- Permit at most one terminal transition. Validate the order PDA and signed receipt against the exact order ID for every proof.
- Provide explicit expiry/refund and dispute transitions. Disputes must stop normal release; resolution requires the documented arbiter policy (prefer threshold/multisig rather than an undocumented single admin).
- Emit enough events for independent transaction reconciliation without exposing secrets or personal data.
- Do not claim production-ready or testnet escrow until the program is built, tested, reviewed, and deployed to the configured Devnet program ID.

## Order and transaction state rules

The product order state and chain attempt state are separate. A submitted transaction is not an authoritative order transition.

### Order states

`draft -> awaiting_funding -> funding_pending -> funded -> in_transit -> proof_pending -> settled`

Exception transitions:

- `funding_pending -> awaiting_funding` only after a verified rejection, expiry, or definitive failure.
- `funded | in_transit | proof_pending -> disputed` only after an authorized dispute request accepted before the configured deadline.
- `funded -> refund_pending -> refunded` only when the configured, chain-enforced cancellation/expiry rule is satisfied and the refund transaction is confirmed.
- `disputed -> resolution_pending -> settled | refunded | partially_resolved` only after an authorized, recorded decision and confirmed corresponding chain transaction.
- Any chain/application mismatch moves to `needs_review`; do not infer success or retry a potentially completed financial action blindly.
- Terminal states cannot be reopened by a client mutation.

### Transaction attempt states

`prepared -> awaiting_signature -> submitted -> pending_confirmation -> confirmed | failed | expired | replaced | needs_review`

Only the reconciliation worker may set `confirmed`, and only after independently validating the finalized Solana transaction against its order, instruction/program ID, accounts, signer, mint, amount, order PDA, state transition, and program events. A browser must never submit a `confirmed` state. Repeated API requests use an idempotency key and return the original result; they do not create duplicate financial effects.

The current frontend keeps only an in-memory sample order and displays `CREATED` as illustrative data. It does not represent the above production state machine.

## Proof and replay/spoofing model

The proof candidate is a buyer-signed receipt, not a secret preimage. Its UTF-8 bytes are the newline-joined canonical fields `wegistics:delivery-receipt:v1`, `order_id`, buyer address, merchant address, amount in base units, and expiry as a Unix timestamp in seconds. The order stores `SHA-256` of those exact bytes as its proof commitment. At delivery, the buyer signs the exact message. A Solana program must validate the Ed25519 verification instruction (including signer, full message, and signature) through the instructions sysvar or another independently reviewed equivalent; requiring a buyer signer alone is not receipt verification. The program also checks the message hash and terms against the order PDA and atomically consumes the order state.

The unique order ID, order-derived PDA, exact-term message, and one-time terminal transition prevent cross-order replay when enforced by the reviewed program. Expiry is checked by the program against chain time, not browser time. This does not prove that the correct goods are inside the parcel, prevent physical collusion, or make GPS reliable. QR secrecy alone is not relied on for authorization.

## Tooling and current blocker

The repository still has no Solana program, Anchor CLI, Solana CLI, Solana SBF build target, wallet adapter, finalized-event reconciler, or testnet deployment. A starter Node/PostgreSQL API foundation exists, but it is not deployed or connected to the client and cannot verify chain events. Therefore, the app labels Solana as the selected target but disables funding/release actions. No transaction or escrow is claimed.

## Trust boundaries and threat assumptions

- Browser state is controlled by the user, can be cleared, and is not an order ledger.
- Wallet keys belong to the user. The app/backend must not create, retain, transmit, log, or persist user seeds or private keys.
- Public transaction signatures supplied by a client are untrusted until fetched and matched to the immutable order terms and finalized program events.
- RPC/indexer data can be stale, unavailable, or inconsistent; processed or confirmed is not necessarily finalized.
- A static QR can be copied. GPS can be spoofed and cannot alone authorize settlement.
- Dispute evidence may contain personal data; access, retention, and deletion rules are required before collection.
- Authenticated API writes need server-side role authorization, validation, rate limits, idempotency, append-only transition events, and safe error responses.
- Mismatches and ambiguous transaction outcomes must be quarantined for review, not resolved through a success-shaped fallback.

## Stage 0 implementation notes

- The web app is pinned to a Solana Devnet **target**, but that target is explicitly disconnected/disabled for escrow actions.
- XRPL is non-MVP and disabled. Unknown adapter/network IDs throw errors.
- Mock orders are in-memory demo fixtures; old localStorage order and wallet records are no longer loaded or written.
- Buyer escrow controls are unavailable. No exception path advances an order to funded, in transit, or settled.
- Investor, vault, and fiat screens are labeled as simulations; they do not represent deposits, insurance, exchange execution, or bank settlement.
- The order-bound receipt encoder has local tests but is not wired to a program or wallet signer; the backend accepts signatures only as explicitly unverified evidence.
- The Stage 1 API/schema foundation and `.env.example` now exist, but are not deployed or connected to the frontend. No transaction reconciler is implemented.

## Required evidence before enabling Stage 1

- Fixed receipt serialization with golden test vectors and Solana program tests for valid, wrong-order, malformed, duplicate, and expired proofs.
- Program unit/integration tests for authorization, token custody, expiry/refund, dispute lock, and authorized resolution.
- Independent program security review and reproducible SBF build/deployment record.
- Non-custodial wallet signing tested end to end; no generated in-app or server-held buyer keys.
- API and database tests for authentication/roles, idempotency, concurrent transitions, finalized transaction reconciliation, dispute deadlines, and append-only events.
- Devnet integration tests proving valid funding, invalid/replayed proof rejection, expiry/refund, dispute resolution, and mismatch quarantine.
- A rehearsed failure/recovery path, privacy review, and explicit pilot/legal approval.
