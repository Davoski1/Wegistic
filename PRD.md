# Wegistics Product Requirements Document

**Status:** Product direction and delivery plan  
**Assessment date:** 2026-11-27  
**Current maturity:** Interactive prototype / proof of concept; not production-ready

This PRD is grounded in the code currently present in this repository. It distinguishes implemented prototype behavior from concepts described in product copy and defines a roadmap that turns the most important gaps into verifiable delivery outcomes. It is not a claim that the proposed production features already exist.

## 1. Product summary

Wegistics aims to help merchants, buyers, and delivery fleets coordinate payment for physical goods using conditional escrow. A buyer should be able to fund an order, inspect a parcel at handover, and authorize release only after the agreed proof is supplied. Disputes should follow an explicit, reviewable resolution path. Fleet underwriting and local-currency settlement are possible later extensions, not prerequisites for proving the core escrow journey.

The current application is a client-side React prototype with merchant, buyer, logistics, investor, and ramp views. It demonstrates the intended workflow, but several screens use sample data or simulated results. The only coherent initial product target should be the end-to-end order-to-escrow-to-handover journey on a single explicitly selected test network.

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
| Web application | React/Vite SPA with role views and a network selector in `web/src/App.jsx` and `web/src/components/Navbar.jsx`. | No sign-in, permissions, server API, or authoritative shared order store. |
| Merchant order flow | Form creates order records and offers checkout-link copying in `web/src/components/MerchantView.jsx`. | Order creation is local state; values and generated IDs are not validated against a backend or made shareable through a route-driven checkout. |
| Buyer flow | Displays order details, a funding action, delivery status, scan action, and a dispute entry point in `web/src/components/BuyerView.jsx`. | Failure handlers can mark an order in transit or settled with fabricated transaction hashes. QR scanning is not wired into the flow, and dispute state has no submission or resolution UI. |
| XRPL | `web/src/services/xrplService.js` connects to XRPL testnet and submits native escrow transactions. | Escrow creation omits the physical-seal condition and finish omits fulfillment; the current integration does not prove the advertised conditional handover. |
| Solana | `web/src/services/solanaService.js` generates a devnet keypair and attempts a faucet airdrop. | Escrow lock/release return generated hashes and do not submit transactions. |
| Contracts | A Soroban escrow draft and XRPL Hooks C source exist. | Neither is wired into the web application or accompanied by a visible contract build, test, audit, or deployment pipeline. The Hook source does not compare the computed digest to a stored condition. |
| Fleet / investor | Logistics and investor dashboards render sample metrics and support UI actions. | Staking, withdrawal, underwriting, riders, yield, and fleet performance are simulated in client state, not vault contracts or verified data. |
| Fiat ramp | A conversion form and transaction history are rendered in `web/src/components/RampView.jsx`. | Bank verification, exchange rates, payment rails, and transaction receipts are simulated; no provider integration exists. |
| Persistence | Orders and wallet display metadata are stored in browser local storage in `web/src/App.jsx`. | Data is device-local, mutable, not synchronized, and unsuitable as an order or financial ledger. |
| Delivery and disputes | The screens communicate delivery and dispute concepts. | No rider application, GPS telemetry service, evidence upload, arbitration workflow, or physical seal provisioning/verification exists. |
| Delivery pipeline | `.github/workflows/deploy.yml` builds and deploys the static web application to GitHub Pages. | No automated test, contract validation, security checks, environment separation, or backend deployment is defined. |

These are meaningful prototype milestones: a role-based UX, order-shaped data, network-specific UI, an XRPL testnet connection, and draft contract logic are present. They are not equivalent to a production escrow or financial service.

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

**Progress already made:** role-based views, demo order data, basic merchant checkout-link UI, network selection, initial XRPL testnet service, draft contract code, and visual design tokens.

**Work to complete:** label all mock data and demo-only actions; inventory unsafe success fallbacks; select one MVP chain/asset and a non-custodial wallet model; define the order lifecycle, trust assumptions, dispute policy, seal protocol, target jurisdiction, and success instrumentation.

**Exit:** product/engineering/security agree on the MVP threat model, transaction state machine, explicit demo boundaries, and a tested scope. No production money movement is enabled in this phase.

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

- Choose the primary chain and asset for the first pilot.
- Decide whether identity is wallet-only or account-based and define recovery responsibilities.
- Specify seal issuance, secret custody, scan behavior, replacement, revocation, and compromised-seal handling.
- Define cancellation/expiry timing, dispute evidence requirements, appeal and refund rules, and who can authorize each outcome.
- Determine target jurisdiction(s), custody model, consumer disclosures, data protection requirements, and whether any later fiat/yield features require regulated partners or licenses.
- Establish pilot risk limits, support capacity, SLOs, and baseline metrics before setting public claims.

## 12. Source of truth

This assessment references the current implementation in [web/src/App.jsx](./web/src/App.jsx), [web/src/components/MerchantView.jsx](./web/src/components/MerchantView.jsx), [web/src/components/BuyerView.jsx](./web/src/components/BuyerView.jsx), [web/src/components/LogisticsView.jsx](./web/src/components/LogisticsView.jsx), [web/src/components/InvestorView.jsx](./web/src/components/InvestorView.jsx), [web/src/components/RampView.jsx](./web/src/components/RampView.jsx), [web/src/services/solanaService.js](./web/src/services/solanaService.js), [web/src/services/xrplService.js](./web/src/services/xrplService.js), [web/src/services/mockData.js](./web/src/services/mockData.js), [contracts/soroban-rust/src/lib.rs](./contracts/soroban-rust/src/lib.rs), [contracts/xrpl-hooks/escrow_seal_hook.c](./contracts/xrpl-hooks/escrow_seal_hook.c), and [.github/workflows/deploy.yml](./.github/workflows/deploy.yml). Product descriptions in [README.md](./README.md) are treated as intended direction, not proof of implementation.
