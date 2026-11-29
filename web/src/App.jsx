import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import Navbar from './components/Navbar';
import MerchantView from './components/MerchantView';
import BuyerView from './components/BuyerView';
import AuthGate from './components/AuthGate';
import { MVP_NETWORK, NETWORKS } from './config/networks';
import { PROGRAM_ID, createSolanaService } from './services/solanaService';

export default function App() {
  const [activeRole, setActiveRole] = useState('merchant');
  const [orders, setOrders] = useState([]);
  const [programStatus, setProgramStatus] = useState(null);
  const [usdcBalance, setUsdcBalance] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [chainError, setChainError] = useState('');
  const [actionError, setActionError] = useState('');
  const [confirmedSignature, setConfirmedSignature] = useState('');
  const [busyAction, setBusyAction] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState(null);
  const [legacyDataCleanupBlocked] = useState(() => {
    try {
      ['wegistics_orders', 'wegistics_merchant_wallet', 'wegistics_buyer_wallet', 'wegistics_network']
        .forEach((key) => localStorage.removeItem(key));
      return false;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'SecurityError') return true;
      throw error;
    }
  });
  const wallet = useWallet();
  const { connection } = useConnection();
  const anchorWallet = useMemo(() => {
    if (!wallet.publicKey || !wallet.signTransaction || !wallet.signAllTransactions) return null;
    return {
      publicKey: wallet.publicKey,
      signTransaction: wallet.signTransaction,
      signAllTransactions: wallet.signAllTransactions,
    };
  }, [wallet.publicKey, wallet.signTransaction, wallet.signAllTransactions]);
  const service = useMemo(
    () => createSolanaService(connection, anchorWallet, wallet),
    [connection, anchorWallet, wallet.signMessage],
  );
  const currentAddress = wallet.publicKey?.toBase58() || '';
  const network = NETWORKS[MVP_NETWORK];

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setChainError('');
    try {
      const status = await service.inspectStatus();
      setProgramStatus(status);
      if (status.deployed && wallet.publicKey) {
        const [chainOrders, balance] = await Promise.all([
          service.listOrders(),
          service.getUsdcBalance(wallet.publicKey),
        ]);
        setOrders(chainOrders);
        setUsdcBalance(balance);
      } else {
        setOrders([]);
        setUsdcBalance(null);
      }
      setLastRefreshed(new Date());
    } catch (error) {
      setOrders([]);
      setUsdcBalance(null);
      setChainError(error instanceof Error ? error.message : 'Devnet request failed.');
    } finally {
      setIsLoading(false);
    }
  }, [service, wallet.publicKey]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const runAction = useCallback(async (label, action) => {
    setBusyAction(true);
    setActionError('');
    setConfirmedSignature('');
    try {
      const result = await action();
      if (!result?.signature) {
        throw new Error(`${label} did not return a confirmed transaction signature.`);
      }
      setConfirmedSignature(result.signature);
      await refresh();
      return result;
    } catch (error) {
      setActionError(error instanceof Error ? error.message : `${label} failed.`);
      return null;
    } finally {
      setBusyAction(false);
    }
  }, [refresh]);

  return (
    <AuthGate>
      <div className="min-h-screen bg-white text-[#171717] flex flex-col font-sans">
        <Navbar
          activeRole={activeRole}
          setActiveRole={setActiveRole}
          currentNetwork={MVP_NETWORK}
        />
        <main className="flex-1 max-w-[1200px] w-full mx-auto px-6 py-8">
          <section aria-label="Devnet escrow status" className="mb-6 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-sm font-bold">Solana Devnet escrow status</h1>
                <p className="mt-1 text-xs text-[#525252]">
                  Program:{' '}
                  <a
                    className="font-mono text-[#7006B7] hover:underline"
                    href={network.explorerAccountUrl(PROGRAM_ID.toBase58())}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {PROGRAM_ID.toBase58()}
                  </a>
                </p>
              </div>
              <button
                type="button"
                onClick={refresh}
                disabled={isLoading}
                className="rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {isLoading ? 'Reading Devnet…' : 'Refresh from Devnet'}
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-xs">
              <span>
                Program:{' '}
                <strong className={programStatus?.deployed ? 'text-emerald-700' : 'text-amber-800'}>
                  {programStatus ? (programStatus.deployed ? 'deployed' : 'not found on Devnet') : 'checking…'}
                </strong>
              </span>
              <span>
                Escrow config:{' '}
                <strong className={programStatus?.configInitialized ? 'text-emerald-700' : 'text-amber-800'}>
                  {programStatus
                    ? (programStatus.configInitialized ? 'initialized' : 'not initialized')
                    : 'checking…'}
                </strong>
              </span>
              <span>
                Wallet: <strong>{currentAddress || 'not connected'}</strong>
              </span>
              {lastRefreshed && (
                <span className="text-[#737373]">
                  Last read: {lastRefreshed.toLocaleTimeString()}
                </span>
              )}
            </div>
            {chainError && (
              <p role="alert" className="mt-3 text-xs text-red-800">
                Devnet read failed: {chainError}
              </p>
            )}
            {legacyDataCleanupBlocked && (
              <p role="alert" className="mt-3 text-xs text-red-800">
                This browser blocked deletion of old prototype data. Clear this site&apos;s browser storage before sharing this device.
              </p>
            )}
            {confirmedSignature && (
              <p role="status" className="mt-3 text-xs text-emerald-800">
                Transaction confirmed on Devnet:{' '}
                <a
                  className="font-mono hover:underline"
                  href={network.explorerTxUrl(confirmedSignature)}
                  target="_blank"
                  rel="noreferrer"
                >
                  {confirmedSignature}
                </a>
              </p>
            )}
            {actionError && (
              <p role="alert" className="mt-3 text-xs text-red-800">
                Transaction was not confirmed: {actionError}
              </p>
            )}
          </section>

          {activeRole === 'merchant' && (
            <MerchantView
              orders={orders}
              connectedAddress={currentAddress}
              service={service}
              programStatus={programStatus}
              onAction={runAction}
              busyAction={busyAction}
            />
          )}
          {activeRole === 'buyer' && (
            <BuyerView
              orders={orders}
              connectedAddress={currentAddress}
              canSignMessage={typeof wallet.signMessage === 'function'}
              usdcBalance={usdcBalance}
              service={service}
              programStatus={programStatus}
              onAction={runAction}
              busyAction={busyAction}
            />
          )}
        </main>
        <footer className="border-t border-[#E5E5E5] py-6 bg-[#F5F5F5]">
          <div className="max-w-[1200px] mx-auto px-6 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-[#737373]">
            <span className="font-bold text-[#171717]">Wegistics Devnet escrow</span>
            <span>Only confirmed Solana Devnet state is displayed as escrow state.</span>
          </div>
        </footer>
      </div>
    </AuthGate>
  );
}
