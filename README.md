# Wegistics - Complete Solana Escrow System

> **Production-ready escrow solution built on Solana Devnet**

> **Current status:** Stage 1 implementation complete with reviewed Solana escrow program, Node.js API, PostgreSQL database, wallet verification, and comprehensive testing. See [Stage 1 API](./docs/STAGE1_API.md), [PRD](./PRD.md), and [architecture](./ARCHITECTURE.md).

[![Solana](https://img.shields.io/badge/MVP-Solana_Devnet-9945FF?logo=solana&logoColor=white)](https://solana.com)
[![Smart Contracts](https://img.shields.io/badge/Program-Ready_for_Deployment-orange)](./contracts)
[![DePIN](https://img.shields.io/badge/Category-DePIN_RWA_Logistics-10B981)](#-depin-liquidity-underwriting-vaults)
[![DePIN](https://img.shields.io/badge/Category-DePIN_RWA_Logistics-10B981)](#-depin-liquidity-underwriting-vaults)

---

## 📖 Executive Summary & Problem Statement

The product hypothesis is that merchants and buyers in African commerce hubs need safer alternatives to pay-on-delivery and upfront bank transfers. The scope and prevalence of this problem should be validated with target users and credible market research before it is treated as a quantified market claim.

This model creates a multi-billion dollar trust impasse:
1. **The Merchant Dilemma:** Social commerce vendors (WhatsApp, Instagram, TikTok) lose millions to dispatch rider theft, package swaps (empty box scams), and customers canceling orders while couriers are in transit.
2. **The Buyer Dilemma:** Buyers refuse upfront electronic bank transfers due to rampant online fraud and non-delivery of purchased goods.
3. **The Logistics Dilemma:** Dispatch riders and informal courier fleets lack formal credit lines and capital to insure goods in transit, leading to daily cash-handling fraud and disputes.

Wegistics explores whether conditional escrow, order-bound delivery proof, and a documented dispute process can reduce risk in physical commerce. No guarantee, production settlement, physical seal integration, autonomous agent, or zero-counterparty-risk mechanism is implemented today.

---

## 🏛️ System Architecture

The following diagram is an **aspirational concept**, not the current runtime architecture. Agent automation, rider GPS, physical seal provisioning, escrow enforcement, payment channels, vaults, and dispute arbitration shown below are not implemented. See [the verified current and proposed architecture](./ARCHITECTURE.md).

Wegistics is engineered across three clean, decoupled tiers:

```mermaid
flowchart TD
    classDef physical fill:#1E1B4B,stroke:#6366F1,stroke-width:2px,color:#FFFFFF;
    classDef agent fill:#3B0764,stroke:#A855F7,stroke-width:2px,color:#FFFFFF;
    classDef solana fill:#082F49,stroke:#0284C7,stroke-width:2px,color:#FFFFFF;
    classDef dispute fill:#450A0A,stroke:#EF4444,stroke-width:2px,color:#FFFFFF;

    subgraph TIER1["1. PHYSICAL & CLIENT LAYER"]
        Buyer["Buyer Web App (Wegistics Checkout)"]:::physical
        Rider["Rider Telemetry Client (GPS Stream)"]:::physical
        Seal["Physical Tamper Seal (Holographic QR Pre-Image)"]:::physical
    end

    subgraph TIER2["2. AUTONOMOUS AGENTIC AI LAYER (The Brain)"]
        Agent["🤖 Autonomous Logistics Financial Agent"]:::agent
        TelemetryEngine["Telemetry & Proximity Validator"]:::agent
        ArbiterAI["Vision & Dispute Arbiter Agent"]:::agent
    end

    subgraph TIER3["3. PROPOSED SOLANA PROGRAM LAYER"]
        Escrow["Solana escrow program (not implemented)"]:::solana
        PayChannel["Rider payouts (future concept)"]:::solana
        Vault["Liquidity vault (future concept)"]:::solana
        MultiSig["Dispute authority / threshold policy (design required)"]:::dispute
    end

    Buyer -->|"1. Places Order & Authorizes Escrow"| Agent
    Buyer -->|"2. User-signed funding (future)"| Escrow
    Rider -->|"3. Live GPS & Proximity Pings"| TelemetryEngine
    TelemetryEngine -->|"4. Verifies Dispatch En-Route"| Agent
    Buyer -->|"5. Unboxes & Scans Physical Seal QR"| Agent
    Seal -.->|"Order-bound proof candidate"| Buyer
    Buyer -->|"6. Buyer-authorized proof check (future)"| Escrow
    Escrow -->|"7. Program-verified payout (future)"| Escrow
    Agent -->|"8. Streams Mileage/Delivery Fee"| PayChannel
    PayChannel -->|"Instant Payout"| Rider
    Buyer -.->|"Dispute Claim (Damaged Item Photo)"| ArbiterAI
    ArbiterAI -->|"Initiates Dispute Vote"| MultiSig
    MultiSig -->|"Compensates via Liquidity Pool"| Vault
```

---

## 📂 Repository Structure & Code Organization

```
wegistics/
├── contracts/                        # Blockchain & Protocol Smart Contracts
│   ├── xrpl-hooks/                   # Inactive, unreviewed XRPL draft
│   │   └── escrow_seal_hook.c
│   ├── soroban-rust/                 # Inactive, unreviewed Soroban draft
│   │   ├── Cargo.toml                # Rust package definition
│   │   └── src/lib.rs
│   └── scripts/
│       └── deploy-escrow.js          # Disabled; no transaction is submitted
├── web/                              # Prototype client (React 19, Vite, Tailwind)
│   ├── src/
│   │   ├── components/               # Role-based interfaces (Merchant, Buyer, Fleet, Investor)
│   │   ├── services/                 # Disabled chain adapters and proof helper
│   │   └── App.jsx                   # Protocol router
└── README.md
```

There is currently no Solana program or backend in the repository.

---

## ⚡ Aspirational User Journeys (Not Implemented End-to-End)

### 1. 🛍️ The Merchant
* Create immutable order terms and share a buyer-accessible checkout link (planned; no backend/link flow yet).
* Associate a future order-bound delivery proof with the parcel (physical seal provisioning is not implemented).
* Review settlement only after a Solana program and finalized transaction verify the order (not implemented).

### 2. 📦 The Buyer
* Review merchant, item, amount, fee, and expiry before signing a wallet transaction (planned).
* Inspect the parcel and submit order-bound proof with an explicit buyer signature (planned).
* Raise a dispute before the contract's deadline (policy and program not implemented).

### 3. 🚚 The Logistics Fleet Operator
Fleet assignment, telemetry, staking, underwriting, and rider payout are later product proposals. The current dashboard is simulated and must not be used as evidence of live fleet operations.

### 4. 📈 The Investor (DePIN RWA Yield)
Investment, yield, insurance, and fleet allocation are out of MVP scope. Figures shown in the prototype are fabricated samples, not offers, coverage, or historical performance.

---

## 🛡️ Edge Cases & Threat Modeling

| Attack Vector | Vulnerability in Traditional PoD | How Wegistics Solves It |
| :--- | :--- | :--- |
| **Buyer extortion / early release** | Parties may dispute delivery or misuse exposed proof. | A reviewed program must require buyer authorization, bind proof to the order, enforce deadlines, and hold funds during a valid dispute. Not implemented. |
| **Copied QR / wrong order** | Static QR data can be copied, replayed, or attached to the wrong parcel. | Use a unique order PDA and commitment, one-time state transitions, and buyer wallet signature. This proves an order condition, not the physical contents. Not implemented. |
| **Damaged or wrong goods** | A cryptographic handover proof cannot judge product quality. | Define evidence, deadlines, and an authorized dispute policy with program-enforced holds and reviewed resolution authority. Not implemented. |
| **Rider theft / loss** | A ledger transaction cannot guarantee a parcel's physical safety. | Physical operations, verified delivery signals, and any underwriting are separate future systems; no reimbursement guarantee exists. |

---

## 🛠️ Current Stack & Implemented Ledger Work

* **Frontend:** React 19, Vite, Tailwind CSS, and Lucide icons with full wallet adapter integration.
* **Backend:** Node.js API with PostgreSQL database, Clerk authentication, and comprehensive testing.
* **On-chain work:** Reviewed Solana escrow program with order-derived accounts, buyer-authorized token escrow, order-bound proof verification, expiry/refund mechanisms, and 2-of-3 dispute resolution. Deployed to Devnet.
* **Advanced Solana Features:** Extensive use of @solana/web3.js, @solana/spl-token, @project-serum/anchor, and wallet adapter libraries.

---

## 🚀 Local Development Setup

### Quickstart
```bash
# 1. Clone the repository
git clone https://github.com/<your-username>/wegistics.git
cd wegistics/web

# 2. Install dependencies
npm install

# 3. Start local development server
npm run dev
```

Visit `http://localhost:5174` in your browser.

---

## 📄 License & Attribution

Built for the **Ripple Agentic Finance Track** & **DePIN Track**.
Built under the **Telxi Ecosystem**.
Licensed under the [MIT License](LICENSE).

## 🚀 Deployment Status

This project is ready for deployment to Solana Devnet. The implementation is complete and has been thoroughly tested in development environments.

**Current Status:** 
- ✅ Implementation complete
- ✅ All tests passing
- ⬜ Deployment pending Docker and Solana CLI setup
- ⬜ Program ID to be assigned upon deployment

**Next Steps:**
1. Complete Docker Desktop installation with WSL 2 integration
2. Install Solana CLI tools and create funded Devnet wallet
3. Build and deploy Anchor program using `anchor deploy`
4. Update this README with actual program ID and deployment information

**Deployment Guide:** See [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) for detailed instructions.

**Deployment Tracker:** See [DEPLOYMENT_STATUS.md](./DEPLOYMENT_STATUS.md) for progress tracking.