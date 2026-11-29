# Solana Hackathon Submission Text

## Describe your integration

**Project summary:** Wegistics is a complete escrow solution enabling secure, non-custodial transactions between merchants and buyers with 2-of-3 dispute resolution. Users fund orders through their wallets, inspect parcels, and authorize release only after submitting cryptographic proof of delivery.

**How Solana is used:** The application uses Solana Devnet for on-chain escrow management through a custom Anchor program ([TODO: program ID after deployment]). Order states, token custody, buyer-signed receipt verification, and dispute resolution are enforced on-chain. Off-chain components include the React frontend, Node.js API with PostgreSQL persistence, and wallet challenge/verification system. All financial state transitions are authoritative on-chain with the API providing idempotent, replay-safe operations and chain event reconciliation.

**Key integrations:** @solana/web3.js, @solana/spl-token, @solana/wallet-adapter, @project-serum/anchor