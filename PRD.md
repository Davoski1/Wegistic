# Wegistics Product Requirements Document

**Status:** Product direction and delivery plan  
**Assessment date:** 2026-11-27  
**Current maturity:** Interactive prototype / proof of concept; not production-ready

This PRD is grounded in the code currently present in this repository. It distinguishes implemented prototype behavior from concepts described in product copy and defines a roadmap that turns the most important gaps into verifiable delivery outcomes. It is not a claim that the proposed production features already exist.

## 1. Product summary

Wegistics aims to help merchants, buyers, and delivery fleets coordinate payment for physical goods using conditional escrow. A buyer should be able to fund an order, inspect a parcel at handover, and authorize release only after the agreed proof is supplied. Disputes should follow an explicit, reviewable resolution path. Fleet underwriting and local-currency settlement are possible later extensions, not prerequisites for proving the core escrow journey.

The current application is a client-side React prototype with merchant, buyer, logistics, investor, and ramp views. It demonstrates the intended workflow, but several screens use sample data or simulated results. The initial product target is an end-to-end order-to-escrow-to-handover journey on **Solana Devnet**, explicitly selected by the user. The chain is a target only; the escrow program and wallet flow are not implemented.

## 2. Problem and users

### Problem

- **Merchants** need a way to ask buyers to pay before dispatch without losing all leverage if an item is not delivered as agreed.
- **Buyers** need understandable terms, evidence of what they are paying for, and a way to raise a dispute before funds are released.
- **Couriers and fleets** need clear assignment and delivery instructions; later, fleets may need accountable collateral and payout workflows.
- **Capital providers** need independently verifiable risk, custody, loss, and yield data before any investment or underwriting product can be responsibly offered.

### Initial user groups

1. **Merchant:** creates an accurately priced order and shares a checkout link.
2. **Buyer:** reviews the order and network, funds a real escrow, and confirms or disputes delivery.
3. **Operations / dispute reviewer:** reviews evidence and resolves a dispute under published rules.

Fleet operators and investors are future user groups until their data and financial actions are real, permissioned, and auditable.

## 3. Product principles

- Make the difference between **demo**, **testnet**, and **production** unmistakable.
- Do not display a successful payment, settlement, stake, or bank transfer unless it has been confirmed by the relevant authoritative system.
- Keep order state and money movement consistent; a UI-only state change must never imply funds moved.
- Explain the buyer's choices, amount, fee, recipient, time limits, and dispute consequences before signing.
- Minimize collection and retention of phone, address, wallet, and delivery data.
- Launch one chain and one jurisdiction first; add another only after the same acceptance and security bar is met.
- Do not market projected APY, insurance, or guarantees without independently supportable data, legal review, and explicit risk disclosure.

## 4. Current progress and maturity

| Area | Progress verified in code | Current limitation |
|---|---|---|
| Web application | React/Vite SPA with role views and a fixed Solana Devnet MVP target. | No sign-in, permissions, integrated API, Solana program, or authoritative shared order store. |
| Merchant order flow | Form creates in-memory demonstration orders. | There is no persistent order service or shareable checkout route; seal labels and fiat conversions are samples only. |
| Buyer flow | Shows an illustrative order and explicitly disabled escrow controls. | No funded/in-transit/settled flow, QR scanner, dispute submission, or production recovery path is available in the UI. |
| Solana | Solana Devnet is selected as the MVP target; an order-bound signed-receipt message encoder and local tests exist. | There is no on-chain Solana escrow program, wallet adapter, transaction reconciliation, dispute hold, or testnet escrow integration; all actions remain disabled. |
| XRPL | Explicitly marked non-MVP and disabled. | No XRPL transaction action is available in the app. |
| Contracts | A Soroban escrow draft and XRPL Hooks C source exist. | Neither is wired into the web application or accompanied by a visible contract build, test, audit, or deployment pipeline. The Hook source does not compare the computed digest to a stored condition. |
| Fleet / investor | Logistics and investor dashboards render sample metrics and support UI actions. | Staking, withdrawal, underwriting, riders, yield, and fleet performance are simulated in client state, not vault contracts or verified data. |
| Fiat ramp | A conversion form and transaction history are rendered in `web/src/components/RampView.jsx`. | Bank verification, exchange rates, payment rails, and transaction receipts are simulated; no provider integration exists. |
| Persistence | An initial PostgreSQL schema and Node API foundation now exist on the Stage 1 branch. | API is not deployed or connected to the SPA; wallet ownership verification, worker/reconciler, database integration tests, and operational deployment remain. |
| Delivery and disputes | The screens communicate delivery and dispute concepts. | No rider application, GPS telemetry service, evidence upload, arbitration workflow, or physical seal provisioning/verification exists. |
| Delivery pipeline | `.github/workflows/deploy.yml` now runs web lint, order-bound proof tests, and a build before static GitHub Pages deployment. | Contract/API tests, security checks, environment separation, and backend deployment remain undefined. |

Stage 0 has removed synthetic buyer settlement paths, generated in-app wallet keys, stale localStorage state, copy-link affordances that did not work across users, and the unsafe deployment demo script. Mock dashboards now carry explicit simulation language. Stage 1 now has an initial API/schema, token validation, idempotent write primitives, and domain tests, but no production identity provider, wallet challenge verifier, chain reconciler, or UI integration. These are safety/foundation improvements, not a completed escrow product. A local order-bound signed-receipt message encoder has unit tests, but it is not wired to a Solana program or wallet signer.

**Stage 1 Status Update:** We have completed a verified SBF build, generated the Anchor IDL, and deployed the escrow program to Devnet at `Hb3nnddWaVAnNF8PPN3xsSNTN8pn9nS9qURg3qMsqU2e`; its on-chain binary hash matches our local artifact. Stage 1 remains in progress: we have not initialized the one-time arbiter configuration, which requires three distinct arbiter addresses, and we still need executable contract tests and end-to-end Devnet transaction validation. Our API still needs wallet-challenge verification and chain reconciliation, and our frontend does not yet provide a verified end-to-end escrow flow. We are not presenting order funding or settlement as live until that work is complete.

## 5. Scope

### MVP scope

- One selected test network and one supported asset.
- Authenticated merchant and buyer identities (or an explicitly designed wallet-only onboarding model).
- Server-backed order creation and a stable, shareable checkout route.
- Real wallet signing and a deployed, reviewed escrow implementation.
- Explicit order state transitions backed by confirmed chain events.
- Real seal/condition verification or a clearly defined alternative proof model.
- Buyer confirmation and a dispute hold path that cannot be bypassed by a UI action.
- Transaction status, recovery, support, and audit history.
- Responsive, accessible interfaces and automated tests for critical journeys.

### Out of scope until later phases

- Multi-chain production settlement.
- Permissionless or retail investment, yield, or insurance products.
- AI-based arbitration or automated adjudication.
- GPS-triggered settlement.
- Naira on/off-ramp or custody of fiat.
- Claims of guaranteed reimbursement or fixed/protected APY.

## 6. Functional requirements and acceptance criteria

| ID | Requirement | Acceptance criteria |
|---|---|---|
| FR-01 | Merchant creates an order | Required fields are validated server-side; order has a collision-resistant ID, immutable quoted asset/amount/fee, clear expiry, and a canonical share URL. Reloading or opening the URL in another session shows the same order. |
| FR-02 | Buyer reviews checkout | Buyer sees merchant identity, item, asset, total, fees, network, expiry, cancellation and dispute terms before signing. An unsupported or expired order cannot be funded. |
| FR-03 | Escrow funding | Buyer signs a real transaction for the displayed amount and recipient. The order advances only after the transaction is confirmed and its details are checked against the order. Rejected, timed-out, or failed transactions remain visibly unsuccessful and retryable. |
| FR-04 | Delivery proof | The agreed seal/proof is provisioned, bound to one order, and verified against the on-chain condition. A duplicate, wrong-order, malformed, or invalid proof cannot release funds. If camera/QR scanning is unavailable, an accessible manual recovery path is provided without weakening verification. |
| FR-05 | Settlement | Only the permitted party/proof can trigger a valid release. UI shows pending until authoritative confirmation; duplicate requests are idempotent and a failed release does not display settled. |
| FR-06 | Dispute | Buyer can submit a reason and evidence before the deadline. The order enters a non-settleable dispute state, the parties receive status updates, and a documented authorized resolution releases the correct amounts exactly once. |
| FR-07 | Recovery and support | Expiry, cancellation, wallet disconnect, chain outage, and transaction replacement have documented states and next steps; every state can be reconciled after reload. |
| FR-08 | Privacy and identity | Only necessary personal data is collected, access is role-restricted, retention/deletion rules are documented, and sensitive information is not persisted in an unprotected browser store. |
| FR-09 | Observability | Operators can trace order ID, chain transaction IDs, state transitions, and error categories without exposing secrets or unnecessary personal data. |
| FR-10 | Product claims | Sample or projected financial metrics are labeled as illustrative until substantiated; production terms, fees, risk statements, and jurisdictional requirements receive legal and compliance approval. |

## 7. Non-functional requirements

- **Security:** Independent review of the production contract and transaction construction before handling value; documented threat model, role/authorization rules, key management, and incident response.
- **Reliability:** No synthetic transaction IDs or success-shaped fallback behavior in production. Retry and reconciliation must not create duplicate financial effects.
- **Accessibility:** Target WCAG 2.2 AA for key journeys, including keyboard use, focus visibility, semantic labels, readable errors, and mobile screen-reader testing.
- **Performance:** Establish a real-user baseline before setting SLOs; proposed initial target is p95 under 2.5 seconds for non-chain page interactions on supported mobile connections.
- **Compatibility:** Validate supported mobile browsers, wallet providers, network availability, and reduced-motion behavior before release.
- **Auditability:** Persist immutable, time-stamped order and dispute transitions with actor and source references.
- **Testing:** Critical business rules have unit/contract tests; funding, proof, failure, and dispute flows have integration tests; checkout has automated accessibility and end-to-end coverage.

## 8. Limitations mapped to planned fixes

| Observed limitation | User/business impact | Planned fix |
|---|---|---|
| Simulated Solana lock and release; fabricated success fallbacks in the buyer flow | User can be told that money moved when no chain transaction exists. | MVP: remove demo fallback from real flows, use explicit demo mode, implement actual escrow, and require confirmation before changing state. |
| XRPL flow does not bind or reveal the seal condition | Current testnet integration does not enforce the promised physical proof. | MVP: define the proof protocol, test the exact condition/fulfillment end to end, and have the contract independently reviewed. |
| Browser-only orders and account state | Checkout links are not reliable across users/devices and cannot serve as a system of record. | MVP: authenticated API and durable database, with server-side authorization and chain reconciliation. |
| No completed dispute flow | Buyer has no effective remedy despite seeing a dispute action. | MVP: implement dispute state machine, evidence handling, deadlines, authorized resolution, and tests before launch. |
| Simulated vault, investor returns, and bank ramp | Misleading financial representations and no real custody or settlement. | Later phases: exclude from MVP; only integrate after licensing/compliance, provider due diligence, real accounting, and risk disclosures. |
| GPS, AI arbiter, and physical seal supply chain exist only in concepts/UI copy | Delivery claims are not independently verifiable. | Later phases: pilot instrumented rider telemetry and seal operations; keep these signals advisory until validated and never let unauthenticated GPS alone release funds. |
| No automated tests or contract release checks found | Regressions or unsafe contract changes can ship undetected. | MVP gate: add tests, CI checks, reproducible contract build, testnet deployment verification, and release approvals. |
| Responsive styling is present, but product-specific accessibility is not verified | Important payment and dispute actions may be difficult or impossible for some users. | MVP: usability sessions, keyboard and assistive-technology audits, and WCAG acceptance testing. |

## 9. Product success measures

Instrument these measures before setting performance targets. The targets below are proposed launch goals, not current results:

- At least 95% of valid testnet-funded orders reach a correctly reconciled terminal state in end-to-end testing.
- Zero cases where the interface reports a settlement without a confirmed matching chain transaction.
- At least 90% of first-time pilot buyers complete checkout without facilitator intervention.
- 100% of dispute cases have a recorded decision, actor, evidence reference, and resulting transaction/state.
- Track order creation-to-funding conversion, funding failure rate, proof failure rate, dispute frequency/resolution time, support requests, and accessibility defects.
- Do not use APY or loss-rate figures as success metrics until they are derived from audited, real operating data.

## 10. Delivery roadmap and progress

Roadmap is capability-based, not a calendar promise. Each phase starts only after its entry decisions and exits only when its gates are met.

### Phase 0 — Prototype hardening and product decisions

**Progress already made:** role-based views, demo order data, selected Solana Devnet target, documented buyer-signed receipt candidate, prototype safety gates, Node/PostgreSQL API/schema foundation, Clerk JWKS verification, and frontend sign-in with `/v1/me` token validation.

**Stage 0 outcome:** prototype clarity and safety gates are implemented and frontend lint/tests/build pass. Real escrow remains disabled. This completes the Stage 0 code/documentation objective, not the Stage 1 escrow MVP.

**Remaining product decisions:** confirm one supported asset, identity/wallet binding and recovery model, jurisdiction, exact dispute policy, and whether physical seal operations are in MVP scope. The receipt is a documented candidate requiring program implementation and review, not a verified production proof.

### Phase 1 — Verifiable single-chain escrow MVP

Build server-backed orders and share links, wallet signing, reviewed escrow contract integration, confirmed-event reconciliation, delivery proof, buyer/merchant notifications, and an operational dispute path. Add contract, service, and end-to-end test coverage plus a mobile/accessibility pass.

**Exit:** critical happy, failure, expiry, retry, and dispute scenarios pass on testnet; no UI-only settlement path remains; contract review findings are resolved or explicitly accepted; support and incident procedures exist.

### Phase 2 — Controlled pilot

Run a limited pilot with invited merchants and delivery partners, conservative transaction limits, a staffed dispute process, support tooling, monitoring, and manual reconciliation. Collect usability, delivery, fraud, transaction failure, and dispute data. Do not promise investment yield or insurance.

**Exit:** pilot metrics and incidents reviewed; operational capacity and legal/compliance path established; reliability, user comprehension, and loss controls meet thresholds approved before the pilot.

### Phase 3 — Production readiness and launch

Complete independent security review and remediation, legal/compliance sign-off for each target market, production key and access controls, privacy/retention controls, disaster recovery, monitoring, incident response, and staged rollout/rollback.

**Exit:** named owners approve launch checklist; no unresolved critical/high security findings; support and treasury controls tested; production transaction and recovery paths verified.

### Phase 4 — Evidence-led expansion

Consider a second chain only with parity tests and a clear support model. Evaluate rider telemetry, physical seal operations, fleet collateral, financing, fiat rails, and automation as separate product proposals. Require provider/legal review, independently verifiable data, risk modeling, and explicit user consent before each financial feature.

**Exit:** each expansion has its own validated user need, feasibility/risk assessment, responsible owner, and acceptance criteria. No expansion is implied by completion of the escrow MVP.

## 11. Dependencies and open decisions

- Solana Devnet is the selected MVP target; select the single supported asset and production network only after program design/review.
- Decide whether identity is wallet-only or account-based and define recovery responsibilities.
- Specify seal issuance, secret custody, scan behavior, replacement, revocation, and compromised-seal handling.
- Define cancellation/expiry timing, dispute evidence requirements, appeal and refund rules, and who can authorize each outcome.
- Determine target jurisdiction(s), custody model, consumer disclosures, data protection requirements, and whether any later fiat/yield features require regulated partners or licenses.
- Establish pilot risk limits, support capacity, SLOs, and baseline metrics before setting public claims.

## 12. Source of truth

This assessment references the current implementation in [web/src/App.jsx](./web/src/App.jsx), [web/src/components/MerchantView.jsx](./web/src/components/MerchantView.jsx), [web/src/components/BuyerView.jsx](./web/src/components/BuyerView.jsx), [web/src/components/LogisticsView.jsx](./web/src/components/LogisticsView.jsx), [web/src/components/InvestorView.jsx](./web/src/components/InvestorView.jsx), [web/src/components/RampView.jsx](./web/src/components/RampView.jsx), [web/src/services/solanaService.js](./web/src/services/solanaService.js), [web/src/services/xrplService.js](./web/src/services/xrplService.js), [web/src/services/mockData.js](./web/src/services/mockData.js), [contracts/soroban-rust/src/lib.rs](./contracts/soroban-rust/src/lib.rs), [contracts/xrpl-hooks/escrow_seal_hook.c](./contracts/xrpl-hooks/escrow_seal_hook.c), and [.github/workflows/deploy.yml](./.github/workflows/deploy.yml). Product descriptions in [README.md](./README.md) are treated as intended direction, not proof of implementation.
