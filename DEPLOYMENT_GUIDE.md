# Wegistics Deployment Guide

## Prerequisites

### System Requirements
- Windows 10/11 with WSL 2
- Docker Desktop for Windows
- Node.js >= 16
- Rust and Cargo (for Anchor)
- Solana CLI tools

### Step 1: Install Docker Desktop

1. Download Docker Desktop from https://www.docker.com/products/docker-desktop/
2. Run installer with these settings:
   - ✓ Per-user installation (Recommended)
   - ✓ WSL 2
   - ✓ Add shortcut to desktop
3. Complete installation and start Docker Desktop
4. Wait for Docker daemon to fully start (check system tray)

### Step 2: Install Solana CLI in WSL

Open Ubuntu WSL terminal and run:

```bash
# Install Solana CLI
curl -sSfL https://release.solana.com/stable/install | sh

# Add to PATH
echo 'export PATH="/home/$(whoami)/.local/share/solana/install/active_release/bin:$PATH"' >> ~/.bashrc
source ~/.bashrc

# Verify installation
solana --version
```

### Step 3: Create and Fund Devnet Wallet

```bash
# Create new wallet (saves to ~/.config/solana/id.json)
solana-keygen new

# Display your public key
solana-keygen pubkey

# Configure for Devnet
solana config set --url devnet

# Airdrop SOL (run 3-4 times to get enough for deployment)
solana airdrop 1
solana airdrop 1
solana airdrop 1
solana airdrop 1

# Check balance
solana balance
```

### Step 4: Install Rust and Anchor

```bash
# Install Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source "$HOME/.cargo/env"

# Install Anchor
cargo install --git https://github.com/coral-xyz/anchor avm --locked --force
avm install latest
avm use latest
```

### Step 5: Build and Deploy Program

```bash
# Navigate to contract directory
cd /mnt/c/Users/halir/Desktop/wegistics/Wegistic/contracts/wegistics_escrow

# Build the program
anchor build

# If successful, deploy to Devnet
anchor deploy

# Note the Program ID from deployment output
```

### Step 6: Update Configuration

After deployment, update your `.env` files:

**API Configuration** (`api/.env`):
```env
DATABASE_URL=your_database_url
CLERK_ISSUER=your_clerk_issuer
CLERK_JWKS_URL=your_clerk_jwks_url
CLERK_AUTHORIZED_PARTIES=your_authorized_parties
CLERK_MERCHANT_USER_IDS=your_merchant_ids
CLERK_BUYER_USER_IDS=your_buyer_ids
CLERK_OPERATIONS_USER_IDS=your_operations_ids
SOLANA_RPC_URL=https://api.devnet.solana.com
SOLANA_NETWORK=devnet
SOLANA_PROGRAM_ID=YOUR_DEPLOYED_PROGRAM_ID_HERE
```

### Step 7: Test Deployment

```bash
# Start API server
cd api
npm start

# In another terminal, start frontend
cd web
npm run dev
```

### GitHub Pages Clerk Configuration

The GitHub Pages workflow builds a static bundle, so local `.env.local` values are not available to it.
In the repository, open **Settings → Secrets and variables → Actions → Variables** and add
`VITE_CLERK_PUBLISHABLE_KEY` with the Clerk **publishable** key (`pk_test_...` or `pk_live_...`).
Then rerun **Deploy Wegistics to GitHub Pages**. The workflow now fails instead of publishing a
bundle that cannot initialize Clerk when this variable is missing. Never use a Clerk secret key
for a `VITE_*` variable; Vite embeds those values in the public browser bundle.

### Troubleshooting

**Docker Issues:**
- Ensure Docker Desktop is running
- Check WSL 2 integration is enabled
- Restart Docker if issues persist

**Solana CLI Issues:**
- Verify PATH includes Solana binaries
- Check firewall settings
- Ensure internet connectivity

**Anchor Build Issues:**
- Ensure Docker is running
- Check Rust installation
- Verify WSL 2 integration

**Deployment Issues:**
- Ensure wallet is funded (need ~1-2 SOL)
- Check program size limits
- Verify program ID uniqueness

### Verification Steps

1. **Program Deployment Verification:**
   ```bash
   solana program show YOUR_PROGRAM_ID
   ```

2. **Wallet Balance Verification:**
   ```bash
   solana balance
   ```

3. **Network Configuration Verification:**
   ```bash
   solana config get
   ```

4. **API Health Check:**
   ```bash
   curl http://localhost:3000/health
   ```

### Common Deployment Errors and Solutions

**Error: "Docker build failed"**
- Solution: Ensure Docker Desktop is running and WSL 2 integration is enabled

**Error: "insufficient balance"**
- Solution: Airdrop more SOL to your wallet

**Error: "program too large"**
- Solution: Optimize program size or request larger allocation

**Error: "connection refused"**
- Solution: Check Solana RPC endpoint and network connectivity

### Post-Deployment Tasks

1. Update README with actual program ID
2. Create demo video showcasing all features
3. Test complete end-to-end workflow
4. Document any custom configurations
5. Prepare submission materials