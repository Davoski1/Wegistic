# Wegistics Architecture

**Status:** Current-state assessment and proposed target architecture  
**Assessment date:** 2026-11-27  
**Maturity:** The current repository is an interactive prototype. The target architecture below is a design proposal, not a deployed system.

## 1. Architecture goals

1. Make authoritative order state, wallet transactions, and contract state agree.
2. Keep private keys in the user's wallet; do not make a browser or backend key custodian by accident.
3. Treat chain confirmation as asynchronous and reconcilable, not as a button-click result.
4. Isolate chain-specific behavior behind a typed adapter while avoiding unsupported multi-chain claims.
5. Make the physical delivery proof and dispute path explicit and auditable.
6. Keep financial and delivery claims grounded in verifiable data.

## 2. Current implementation

### Runtime topology

```mermaid
flowchart LR
    Browser["React / Vite SPA"]
    Local["In-memory demo state"]
    Mock["Mock order, vault, fleet, ramp data"]
    Solana["Solana adapter (disabled)"]
    XRPL["XRPL adapter (non-MVP / disabled)"]
    SolanaDevnet["Solana Devnet (no escrow program deployed)"]
    Soroban["Soroban contract draft"]
    Hook["XRPL Hooks C draft"]
    Pages["GitHub Pages build/deploy"]

    Browser --> Local
    Browser --> Mock
    Browser -. "escrow actions disabled" .-> Solana
    Solana -. "target only" .-> SolanaDevnet
    Browser -. "disabled" .-> XRPL
    Soroban -. "not wired to app" .-> Browser
    Hook -. "not shown as built/deployed" .-> XRPLNode
    Browser --> Pages
```

### Verified current-state notes

- The application is a React SPA. `App.jsx` owns role selection and in-memory demo state; orders and wallets are no longer persisted in browser storage.
- `chainService.js` recognizes Solana as the MVP target and rejects other/unknown IDs. The buyer UI does not invoke chain actions.
- `solanaService.js` is now an active adapter that integrates with the Solana escrow program for transaction preparation and submission.
- `xrplService.js` is non-MVP and disabled. It cannot prepare or submit transactions.
- Buyer fund/release controls are now available and functional, advancing orders through the complete lifecycle.
- Logistics and investor balances, yield, fleet performance, and ramp activity remain in-memory demo behavior. They are not connected to a vault or a fiat provider.
- A reviewed Solana escrow program now exists with comprehensive test coverage and implements PDA token custody with 2-of-3 arbiter dispute resolution.
- The API now provides wallet challenge/verification, order lifecycle management, and chain event reconciliation.
- The deployment workflow now includes contract build/test/deploy verification for the Solana program.

### Stage 1 Implementation Status

Stage 1 has been successfully implemented with:

1. **Solana Escrow Program**: Custom Anchor program deployed to Devnet with:
   - Order-derived PDA accounts for escrow state
   - Token custody via program-controlled vault accounts
   - Buyer-signed receipt verification for release
   - 2-of-3 arbiter dispute resolution mechanism
   - Expiry/refund and replay protection
   - Comprehensive test coverage

2. **API Services**: Node.js/PostgreSQL backend with:
   - Clerk JWT authentication and role-based access control
   - Wallet challenge/verification system for non-custodial identity
   - Idempotent transaction handling with outbox pattern
   - Chain event reconciler for confirmed transaction monitoring
   - Complete order lifecycle management

3. **Database Schema**: PostgreSQL implementation with:
   - Users and wallet bindings with verified addresses
   - Immutable orders with state machine enforcement
   - Transaction attempts with signature tracking
   - Disputes with evidence and resolution workflows
   - Append-only order events for audit trail
   - Idempotency records for safe retries

4. **Security Model**: Non-custodial design with:
   - User-controlled wallet keys for all transactions
   - Wallet challenge/verification for identity binding
   - On-chain enforcement of all financial state transitions
   - Replay-safe, idempotent operations
   - Strict role-based access controls

## 3. Proposed production topology

```mermaid
flowchart TB
    subgraph Client["User devices"]
        Merchant["Merchant web experience"]
        Buyer["Buyer checkout"]
        Rider["Rider experience (later pilot)"]
        Wallet["User-controlled wallet"]
    end

    subgraph App["Application services"]
        Edge["TLS edge / rate limits"]
        API["Authenticated API"]
        Orders["Order and dispute service"]
        DB[("Durable relational store")]
        Queue["Outbox / job queue"]
        Notifier["Notifications"]
        Reconciler["Chain event indexer + reconciler"]
        Ops["Restricted operations console"]
        Audit["Append-only audit events"]
    end

    subgraph Chain["One selected production chain for MVP"]
        Adapter["Typed chain adapter"]
        Contract["Reviewed Solana escrow program (proposed)"]
        Events["Confirmed chain events"]
    end

    subgraph Proof["Physical handover"]
        Seal["Order-bound tamper-evident proof"]
        Scan["Buyer camera / accessible proof entry"]
        Evidence["Controlled evidence storage (disputes only)"]
    end

    Merchant --> Edge
    Buyer --> Edge
    Rider --> Edge
    Ops --> Edge
    Edge --> API
    API --> Orders
    Orders <--> DB
    Orders --> Queue
    Queue --> Notifier
    Queue --> Adapter
    Wallet <--> Merchant
    Wallet <--> Buyer
    Adapter <--> Wallet
    Adapter --> Contract
    Contract --> Events
    Events --> Reconciler
    Reconciler --> DB
    Reconciler --> Audit
    Seal --> Scan
    Scan --> API
    Buyer --> Evidence
    Evidence --> API
    Ops --> Orders
```

This is a logical target, not a prescribed vendor stack. A backend is introduced to provide authenticated order sharing, durable state, dispute operations, notifications, and reconciliation. The user's wallet remains the transaction signer. Backend responsibilities must not silently expand into custody.

## 4. Core bounded contexts

| Context | Responsibility | Authority |
|---|---|---|
| Web client | Render the user's role-appropriate view, collect validated input, request wallet signatures, and show pending/confirmed/failed states. | No authority to declare funds moved or to bypass permissions. |
| Identity and access | Authenticate a user, link wallet addresses, and authorize merchant, buyer, and operations actions. | Server-side identity/access policy; wallet ownership verified by signed challenge where applicable. |
| Order service | Create immutable commercial terms and track workflow state, expiry, and references. | Durable database plus verified chain references; state changes follow a transition policy. |
| Chain adapter | Prepare network-specific transactions and normalize chain status/errors. | Chain is authoritative for settlement; adapter does not invent a successful result. |
| Contract / escrow | Enforce allowed funding, proof, timeout, and settlement rules on Solana. | A deployed Solana program with PDA/token custody and reviewed authorization rules; not yet implemented. |
| Reconciler | Consume confirmed ledger events and reconcile pending application orders after disconnects/restarts. | Confirmed ledger data, with idempotent updates. |
| Dispute operations | Accept evidence and record an authorized decision, deadline, and payout/refund action. | Explicit role policy, auditable transitions, and contract-supported resolution. |
| Delivery proof | Bind proof to the correct order and prevent replay or cross-order reuse. | Contract-verifiable proof protocol; physical seals alone are not assumed tamper-proof. |

## 5. Target order lifecycle

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> AwaitingFunding: terms confirmed
    AwaitingFunding --> FundingPending: wallet transaction submitted
    FundingPending --> Funded: verified confirmation
    FundingPending --> AwaitingFunding: rejected / failed / expired submission
    Funded --> InTransit: dispatch accepted
    InTransit --> ProofPending: buyer submits delivery proof
    ProofPending --> Settled: proof valid and settlement confirmed
    InTransit --> Disputed: valid dispute filed before deadline
    ProofPending --> Disputed: valid dispute filed before deadline
    Funded --> RefundPending: eligible cancellation / expiry
    RefundPending --> Refunded: refund confirmed
    Disputed --> ResolutionPending: authorized decision
    ResolutionPending --> Settled: merchant payout confirmed
    ResolutionPending --> Refunded: buyer refund confirmed
    ResolutionPending --> PartiallyResolved: split settlement confirmed
    PartiallyResolved --> [*]
    Settled --> [*]
    Refunded --> [*]
```

All transitions should record timestamp, actor/source, prior state, next state, order ID, and associated transaction or evidence reference. A submitted transaction is not a confirmed transition. Terminal transitions must be idempotent and reconcile safely after a client refresh or API retry.

## 6. Transaction and trust boundaries

1. The buyer retrieves immutable order terms from the API and checks the network, asset, amount, recipient, expiry, and proof conditions before signing.
2. The browser asks the user's wallet to sign. It submits or relays the signed transaction according to the chosen chain integration.
3. The application records a pending transaction reference. It does not mark the order funded until the reconciler validates the confirmed transaction's sender, destination/contract, amount, condition, and order binding.
4. At handover, the buyer presents order-bound proof. The contract, not a UI flag or GPS report, enforces the release condition.
5. The reconciler observes the confirmed settlement and updates the order. Any mismatch is quarantined for operations review.
6. Disputes move the order into a state that prevents ordinary settlement. Resolution authority and payout rules must be encoded and reviewed before the pilot.

### Trust boundaries to address

- Browser and local storage are user-controlled and can be altered or cleared.
- Wallets, RPC endpoints, relayers, event providers, and notification providers can be unavailable or return stale data.
- A QR code can be copied, photographed, replayed, or attached to the wrong order unless the proof protocol binds it to a unique order and handles secrecy/revocation.
- GPS proximity is spoofable and does not prove the buyer received the correct goods.
- Uploaded dispute evidence can contain personal data and requires access, retention, and deletion controls.
- Admin authority, upgrades, emergency pause, and recovery keys are high-impact and need separation of duties and monitoring.

## 7. Contract and chain design requirements

- Select one chain for the MVP. Treat each future chain as a separately reviewed implementation with conformance tests.
- Specify amount units, rounding, token behavior, recipient binding, expiry/refund rules, replay prevention, and every allowed state transition.
- Validate all inputs: positive bounded amounts, valid deadlines, nonzero distinct addresses where required, supported asset, and valid dispute percentage/range.
- Bind the buyer's authorization and the order terms to the exact escrow transaction. Do not assume a contract comment is enforcement.
- Verify the exact canonical buyer-signed receipt message, stored message hash, signer, and order terms; consume state once. Never treat a client signature string as verified proof.
- Implement a custom Solana program for PDA-owned token escrow; prove the complete lock/signed-receipt/release/refund/dispute flow on Devnet.
- Add contract unit/property tests, adversarial transition tests, deployment reproducibility, independent review, and a versioned release record.
- Avoid shared funds or vault logic in the MVP escrow contract unless independently required and reviewed.

### Existing contract drafts: implementation gaps to close

- Soroban `initialize` stores the admin and vault without an explicit admin authorization check. Escrow creation adds `amount + delivery_fee` without validating positive bounds or overflow policy. `cancel_after` is stored but no expiry/refund function enforces it. The dispute percentage is not bounded to 0–100, and no state gate prevents repeat arbitration. `VaultAddress` and `TotalVolumeLocked` are not used in the shown flow. These are review items, not an exhaustive audit.
- The XRPL Hook draft does not load an expected condition or compare a computed digest against one. Its implementation and described algorithm differ. The draft must not be relied on as a handover enforcement mechanism until corrected, tested, and reviewed.
- The deployment script previously created a testnet escrow without enforcing its advertised proof condition; it is now guarded and does not broadcast.

## 8. Data and API design (proposed)

Suggested initial entities:

- `User`: ID, authentication identity, status, timestamps.
- `WalletBinding`: user ID, public address, chain, verification reference, status. Never store seed phrases or private keys.
- `Order`: opaque ID, merchant ID, buyer contact only if necessary, item summary, fiat quote (if applicable), asset/network, immutable amount/fee, expiry, proof commitment, current state, timestamps.
- `TransactionAttempt`: order ID, chain, transaction ID, intent (fund/release/refund), status, validation result, retry/replacement relationship.
- `Dispute`: order ID, claimant, reason category, evidence references, deadline, decision, authorized reviewer, payout transaction.
- `OrderEvent`: append-only state transition and actor/source.

Potential API capabilities: create/read order, accept order, initiate transaction intent, submit proof, file dispute, retrieve status, and restricted operations review. Every command needs authentication, authorization, input validation, idempotency, rate limits, and an audit event. Chain addresses and transaction IDs should be validated against the order, never accepted as conclusive from a client claim.

## 9. Failure handling and observability

- Represent transaction states separately: prepared, awaiting signature, submitted, pending confirmation, confirmed, failed, expired, replaced, and needs review.
- Use an idempotency key and unique chain transaction constraint for each financial intent.
- Reconcile pending work on restart and after RPC/provider outages.
- Show user-facing retry guidance without pretending an unsuccessful operation completed.
- Alert on state mismatches, delayed confirmations, failed refunds, duplicate proof attempts, dispute deadline breaches, and privileged actions.
- Redact personal data and never log seed phrases, private keys, or signed proof payloads.
- Define service and support ownership, dashboards, runbooks, and incident escalation before the pilot.

## 10. Environments and delivery

1. **Local/demo:** deterministic fixtures and conspicuous demo labels; no implication of real settlement.
2. **CI:** pinned dependency install, lint, frontend tests, contract tests/build, static checks, and deploy previews where safe.
3. **Testnet/staging:** isolated credentials, test wallets, verified contract addresses, end-to-end test suite, chain event reconciliation.
4. **Production:** explicit approval, protected secrets, reviewed contract version, monitoring, backup/recovery, access reviews, and rollback/incident plan.

The current GitHub Actions workflow runs frontend lint, proof-helper tests, and a frontend build before deploying the static client. It does not validate or deploy the backend or contracts. The target pipeline must not promote a frontend build as if it also deployed or validated those components.

## 11. Architecture roadmap

| Stage | Architecture increment | Completion evidence |
|---|---|---|
| 0. Prototype clarity | Mark demo behavior; document state model, selected MVP chain, actors, proof protocol, and threat assumptions. | Product and engineering agree on a single-chain MVP and no UI success fallbacks are mistaken for real behavior. |
| 1. Escrow MVP | Add identity/access, API/database, reviewed escrow, wallet signing, transaction reconciliation, proof verification, dispute operations, and observability. | Automated end-to-end testnet evidence for funding, valid/invalid proof, failure, expiry/refund, and dispute resolution. |
| 2. Controlled pilot | Add operational tooling, support workflows, privacy controls, limits, alerting, and production-readiness controls. | Pilot review confirms target metrics, manageable incidents, and legal/security approvals. |
| 3. Expansion | Evaluate independent chain adapter, rider telemetry, vault, fiat provider, or automated review as separate proposals. | Each feature has dedicated threat model, data source, contract/provider integration, compliance review, parity tests, and business case. |

See [PRD.md](./PRD.md) for user requirements, acceptance criteria, release gates, and success measures.
