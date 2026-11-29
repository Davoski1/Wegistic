# Wegistics UI/UX Specification

**Status:** Current-state UX assessment and proposed direction  
**Assessment date:** 2026-11-27  
**Maturity:** Current screens are a visual prototype; recommendations below describe future work.

## 1. UX objective

Help a buyer and merchant understand the exact order, payment state, delivery proof, and available next action without suggesting that a prototype action or unconfirmed transaction has moved money. Optimize the first release for the buyer's checkout and handover journey; do not give equal production prominence to unimplemented investment, insurance, or bank transfer features.

## 2. Users and primary needs

| User | Primary need | UX risk to avoid |
|---|---|---|
| Merchant | Create correct order terms and share a link. | Creating an order that is only visible on the merchant's device or showing an unverified wallet as a payout destination. |
| Buyer | Verify who is asking for payment, what is being paid, and how to confirm or dispute delivery. | Confusing a mocked/failing transaction with a real escrow, or being pressured into signing unclear terms. |
| Operations / reviewer | Review an open dispute and understand the order and evidence history. | Making an unrecorded or unauthorized decision. |
| Fleet/investor (later) | Understand verified collateral allocation, risk, and returns. | Treating illustrative APY, rider counts, or insurance claims as real financial assurances. |

## 3. Current UX progress and limitations

### Progress present

- Five role-oriented screens are reachable from the shared navigation; Logistics, Investor, and Fiat Ramp are explicitly labeled demo views.
- Merchant and buyer flows describe the basic order, escrow, and handover concepts.
- Responsive layout primitives and a consistent purple/neutral visual vocabulary are used.
- Order states and transaction links are represented in the UI; buyer escrow controls are now disabled rather than implying a wallet or transaction flow exists.
- The existing [Styleguide.md](./Styleguide.md) defines color, typography, spacing, and component guidance.

### Gaps confirmed in the current screens

- Navigation labels Logistics, Investor, and Fiat Ramp as demo views; the app-wide notice states that no funds move.
- Merchant order data is in-memory only. Shareable checkout links are now explicitly unavailable instead of copying a URL that could not load that order for another user.
- Buyer lock/release actions and generated success hashes have been removed; no live wallet-signing or escrow flow is available.
- The buyer has no QR scanner or dispute form. The checkout now explains that funding, scanning, release, and disputes are unavailable.
- Delivery ETA, rider identity, seal serial, escrow records, fleet metrics, and transaction history can be sample values.
- Investor staking, withdrawals, balances, APY, and fleet statistics are client-side demonstrations. Ramp account-name validation and transfer receipts are also simulated.
- Responsive styling exists, but key flows have no documented accessibility verification, loading/error/recovery specification, or usability evidence.
- User wallet keys are no longer generated or persisted by the frontend. A non-custodial wallet adapter has not yet been integrated.

## 4. Recommended information architecture

### MVP navigation

- **Merchant:** Orders, Create order, Help.
- **Buyer:** Order checkout / order status, Help and dispute.
- **Operations:** Restricted dispute queue and order audit (separate authenticated surface).
- **Prototype-only surfaces:** Logistics dashboard, Investor dashboard, and Fiat ramp should be labeled "Demo / not available for real funds" or removed from the production navigation until their integrations and approvals exist.

### Order screens

1. **Merchant order creation:** Item and amount → network/asset and fees → recipient and expiry → confirm immutable terms → share link.
2. **Buyer checkout:** Merchant/order identity → item/total/fees/network → plain-language escrow and dispute terms → wallet confirmation.
3. **Funding pending:** Clear pending state, transaction reference, refresh/retry guidance, and cancellation implications.
4. **In transit:** Delivery details, verified/last-updated status, inspection instructions, and dispute deadline. Do not imply live GPS unless a live, verified source is connected.
5. **Handover proof:** Explain seal integrity check, ask for camera permission only when needed, show scan frame/help, provide accessible fallback, and confirm what signing will do before opening the wallet.
6. **Settled / refunded:** Confirm only after ledger reconciliation; show verified transaction, recipient, amount, timestamp, and support link.
7. **Dispute:** Reason, evidence guidance, privacy notice, submission receipt, deadline, case status, decision explanation, and resulting transaction.

## 5. Core journey behavior

### Merchant creates and shares an order

- Clearly distinguish a saved draft from a published, payable order.
- Validate amount, currency, fee, destination, delivery address, and contact details; show inline errors tied to fields.
- Show the merchant a review summary before creating the order.
- Share a canonical checkout URL. Provide copy confirmation and a non-clipboard fallback.
- Never generate or imply a valid on-chain seal merely from entering a serial string.

### Buyer funds the order

- Show merchant identity and enough order detail to detect an unexpected or altered request.
- Present total cost, separate fees, chain/asset, expiry, and what condition releases escrow.
- Explain wallet connection/signature in plain language; never request a seed phrase.
- Use distinct status labels: "Awaiting wallet", "Submitted", "Confirming", "Funded", "Failed", and "Needs attention".
- A failure must preserve the order and provide a safe retry/check-status path without advancing to delivery.

### Buyer receives the parcel

- Show the parcel and seal instructions before requesting camera access.
- Explain that a physical seal can be tampered with and what the buyer should do if it is broken.
- Bind proof to the correct order; show scan result and exact release consequence before wallet authorization.
- Keep a visible dispute action before release and during its allowed window.
- For camera denial, device incompatibility, or scan failure, provide an accessible support path that does not bypass contract proof rules.

### Buyer raises a dispute

- Make the deadline, required reason, evidence types, and review process clear before submission.
- Avoid implying that AI has decided the case unless a validated, accountable review system exists.
- Confirm receipt and show the case status. Explain whether funds are held and what each possible outcome means.

## 6. Visual and interaction system

Use the existing design tokens as a starting point, after reconciling brand context and product requirements:

- **Brand:** Purple primary actions with neutral white/gray surfaces; use red only for errors/danger and green only for confirmed success.
- **Typography:** Preserve a readable hierarchy; transaction IDs and addresses may use monospace but must be copyable and screen-reader understandable.
- **Layout:** Existing 8-point spacing and responsive card patterns can be retained; checkout content should prioritize critical terms over decorative dashboards.
- **Buttons:** One clear primary action per state; label with outcome ("Review and fund escrow"), not ambiguous verbs such as "Continue".
- **Status:** Use text plus icon/color, include timestamps and "last updated", and distinguish local submission from verified finality.
- **Forms:** Persistent labels, required/optional indication, field-level validation, format hints, and errors that remain visible until corrected.
- **Motion:** Short, nonessential transitions only; respect `prefers-reduced-motion`.
- **Empty/error states:** Explain why the state is empty or failed, what data is unavailable, and a safe next action.

The style guide currently describes some unrelated learning-product language and asserts accessibility goals that are not verified in the application. Align brand/product terminology and treat accessibility statements as requirements to test, not completed compliance claims.

## 7. Accessibility and responsive requirements

Target WCAG 2.2 AA for key flows. Validate with automated checks plus keyboard and assistive-technology review.

- All actions are keyboard-operable with visible focus and logical focus order.
- Use semantic headings, form labels, buttons, dialogs, tables, and live regions for asynchronous status updates.
- Do not communicate status with color alone; maintain contrast and readable text at zoom.
- Errors identify the affected field and describe how to fix it.
- QR scanning has instructions, announced camera/scan status, permission-denial recovery, and a non-camera alternative consistent with the security model.
- Transaction confirmation and dispute decisions are understandable when read by a screen reader.
- Touch targets should meet or exceed 44 by 44 CSS pixels where practical.
- Test small mobile screens, landscape, large text/zoom, slow connections, and reduced motion.

## 8. Content, trust, and safety rules

- Label sample orders, balances, exchange rates, transaction histories, and yields as illustrative in demo mode.
- Never display "paid", "settled", "insured", "verified", "live", "instant", or "guaranteed" unless the underlying source and condition are actually verified.
- Show testnet and production network labels persistently; include a warning before a user signs a testnet transaction.
- Explain fees, timeouts, reversal limitations, and dispute terms before authorization.
- Avoid guaranteed-return language and insurance claims unless substantiated, legally reviewed, and supported by real contractual coverage.
- Minimize personal data in checkout URLs and browser persistence. Provide privacy notice and retention guidance at collection points.

## 9. UX instrumentation and research

Instrument state transitions without logging secrets or unnecessary personal data:

- merchant order draft → published → link copied/opened;
- checkout reviewed → wallet connected → signature submitted → confirmed/failed;
- delivery proof started → completed/failed;
- dispute started → submitted → decision;
- abandonment point, time to completion, support request, and device/accessibility errors.

Conduct moderated testing with merchants, buyers, and users of assistive technology before a pilot. Validate comprehension of escrow, fees, proof, failure, and dispute outcomes. Establish a baseline; a proposed goal is 90% of first-time pilot buyers completing checkout without facilitator help, subject to study design and sufficient sample size.

## 10. UX roadmap and progress

| Stage | UX work | Progress/outcome |
|---|---|---|
| 0. Prototype clarity | Add demo labels, mark simulated balances/transactions, suppress success-shaped fallbacks, and record usability/accessibility defects. | Builds on existing role views and visual tokens; no claim that real escrow or bank flows work. |
| 1. MVP checkout | Implement canonical order links, explicit terms review, wallet signing states, verified pending/success/failure states, proof and dispute journeys, support/recovery guidance. | Buyers and merchants can complete a testnet journey without misleading states. |
| 2. Pilot usability | Run mobile, keyboard, screen-reader, and moderated usability tests; refine copy, error recovery, and support handoff. | Evidence that users understand amount, status, proof, and dispute choices; critical accessibility issues fixed. |
| 3. Controlled expansion | Add fleet, investment, telemetry, or fiat experiences only when their data and underlying service are real and reviewed. | Each new area includes clear risk disclosures, accurate status, and its own user research and compliance review. |

Related requirements and release gates are in [PRD.md](./PRD.md); the system boundaries and data flow are in [ARCHITECTURE.md](./ARCHITECTURE.md).
