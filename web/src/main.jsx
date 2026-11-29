import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ClerkProvider } from '@clerk/react';
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';
import { PhantomWalletAdapter } from '@solana/wallet-adapter-phantom';
import '@solana/wallet-adapter-react-ui/styles.css';
import './index.css';
import App from './App.jsx';
import ClerkConfigurationRequired from './components/ClerkConfigurationRequired.jsx';
import { MVP_NETWORK, NETWORKS } from './config/networks.js';

const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
const endpoint = import.meta.env.VITE_SOLANA_RPC_URL || NETWORKS[MVP_NETWORK].endpoint;
const wallets = [new PhantomWalletAdapter()];
const appUrl = new URL(import.meta.env.BASE_URL, window.location.origin).href;

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>
          {publishableKey
            ? (
              <ClerkProvider
                publishableKey={publishableKey}
                signInFallbackRedirectUrl={appUrl}
                signInForceRedirectUrl={appUrl}
                signUpFallbackRedirectUrl={appUrl}
                signUpForceRedirectUrl={appUrl}
              >
                <App />
              </ClerkProvider>
            )
            : <ClerkConfigurationRequired />}
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  </StrictMode>,
);
