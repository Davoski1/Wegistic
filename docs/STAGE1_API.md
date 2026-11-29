# Stage 1 API Foundation

**Status:** Initial API/database foundation; not production-ready and not chain-integrated.

## What exists

- React sign-in via Clerk, token forwarding to the API, and an authenticated `/v1/me` check.
- Node.js HTTP API using PostgreSQL, parameterized SQL, explicit role checks, bounded JSON bodies, and per-IP rate limits.
- Clerk-compatible RS256 bearer-token validation using Clerk's hosted JWKS, issuer, expiry, authorized-party (`azp`), and user ID. Roles are mapped from server-only Clerk user ID allowlists; browser token claims cannot grant roles. The API does not issue login tokens or trust wallet-address claims.
- Relational tables for users, verified wallet bindings, immutable order terms, transaction attempts, disputes, append-only order events, idempotency records, and an outbox.
- Create/read order, accept intent, record transaction attempts/submissions, record unverified proof submissions, and file/record dispute decisions.
- Repeated writes require an `Idempotency-Key`; key reuse with a different payload is rejected.
- Client-submitted transaction signatures remain pending. A client cannot set a transaction to confirmed or set an order to settled/refunded.

The wallet binding table has no write route yet. Clerk account identity is not proof of wallet ownership. Do not accept a wallet address from frontend metadata as verified; add a server-issued, one-time wallet challenge and verify its signature before creating a wallet binding.

## Stage 1 Status: In Progress

We have built an API foundation with Clerk authentication, initial order/transaction routes, a PostgreSQL schema, and unit tests for validation, authentication, and state rules. The API itself is not deployed, and our full escrow flow is not yet verified end-to-end. We built and deployed the Anchor escrow program to Devnet at `Hb3nnddWaVAnNF8PPN3xsSNTN8pn9nS9qURg3qMsqU2e`; its one-time arbiter configuration remains uninitialized, and we have not completed an end-to-end Devnet transaction test.

Still required: verify buyer-signed receipt instructions on-chain, pin the official Devnet USDC mint, configure independent 2-of-3 arbiters, add executable contract tests, verify wallet ownership if the API relies on wallet identity, implement finalized-chain reconciliation, and connect the frontend to wallet-signed on-chain actions. Database integration tests and an outbox worker are also not present. Until those checks pass, do not claim funds were escrowed or settled, and keep production financial controls disabled.

## Local setup

1. Install PostgreSQL and create a database/user. Set `DATABASE_URL` to the server-provided connection string.
2. Copy the root `.env.example` to `api/.env` and load it in the API process. Never commit `.env`.
3. Copy `web/.env.example` to `web/.env.local`. Set `VITE_CLERK_PUBLISHABLE_KEY` from Clerk's Publishable key and `VITE_API_BASE_URL=http://localhost:3000`. This key is public frontend configuration; never use the Clerk Secret key in the browser.
4. Create a Clerk application. Copy the Clerk instance issuer and JWKS URL into `CLERK_ISSUER` and `CLERK_JWKS_URL`; configure `CLERK_AUTHORIZED_PARTIES` with the exact web origin (local Vite is `http://localhost:5173`).
5. Start the frontend, sign in, and use the Clerk dashboard Users page to find your account's Clerk user ID. Add that ID to exactly one server-only allowlist (`CLERK_MERCHANT_USER_IDS`, `CLERK_BUYER_USER_IDS`, or `CLERK_OPERATIONS_USER_IDS`). Restart the API after changing the list. Never accept a role from browser-controlled data.
6. Set `API_PORT`. `SOLANA_RPC_URL`, `SOLANA_NETWORK`, and `SOLANA_PROGRAM_ID` are future reconciler configuration, not used to declare confirmations by this API.
7. From `api/`, run `npm ci`, `npm run db:migrate`, `npm test`, and `npm start`.
8. `GET /health` checks API-to-database connectivity; authenticated `GET /v1/me` checks the Clerk session and returns whether a server-assigned role exists. Keep private settings only in local `api/.env` or private backend/worker hosting variables. Never put tokens, database credentials, or signing secrets in `VITE_*` settings.

The `.env.example` placeholders are intentionally nonfunctional. User wallet private keys and seed phrases do not belong in any environment variable, backend database, API request, or log.
