import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import Navbar from './components/Navbar';
import MerchantView from './components/MerchantView';
import BuyerView from './components/BuyerView';
import AuthGate from './components/AuthGate';
import { MVP_NETWORK, NETWORKS } from './config/networks';
import { PROGRAM_ID, createSolanaService } from './services/solanaService';

const compactAddress = (value) => (value ? `${value.slice(0, 6)}…${value.slice(-4)}` : 'Not connected');

export default function App() {
  const [activeRole, setActiveRole] = useState('merchant');
  const [orders, setOrders] = useState([]);
  const [chainOrderCount, setChainOrderCount] = useState(0);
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
        setChainOrderCount(chainOrders.length);
        setUsdcBalance(balance);
      } else {
        setChainOrderCount(0);
        setUsdcBalance(null);
      }
      setLastRefreshed(new Date());
    } catch (error) {
      setChainOrderCount(0);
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

  const statusItems = [
    {
      label: 'Program',
      value: programStatus ? (programStatus.deployed ? 'Deployed' : 'Not found') : 'Checking…',
      tone: programStatus?.deployed ? 'text-emerald-700' : 'text-amber-800',
    },
    {
      label: 'Escrow config',
      value: programStatus
        ? (programStatus.configInitialized ? 'Initialized' : 'Not initialized')
        : 'Checking…',
      tone: programStatus?.configInitialized ? 'text-emerald-700' : 'text-amber-800',
    },
    {
      label: 'Wallet',
      value: compactAddress(currentAddress),
      tone: currentAddress ? 'text-[#171717]' : 'text-[#737373]',
    },
    {
      label: 'On-chain orders',
      value: chainOrderCount.toString(),
      tone: 'text-[#171717]',
    },
  ];

  return (
    <AuthGate>
      <div className="flex min-h-screen flex-col bg-[#FAFAFA] font-sans text-[#171717]">
        <Navbar
          activeRole={activeRole}
          setActiveRole={setActiveRole}
          currentNetwork={MVP_NETWORK}
        />
        <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
          <section
            aria-label="Devnet escrow status"
            className="mb-6 overflow-hidden rounded-2xl border border-[#E5E5E5] bg-white shadow-sm"
          >
            <div className="flex flex-col gap-4 border-b border-[#F0F0F0] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#F3E8FF] text-[#7006B7]">
                  <Activity className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-sm font-bold">Devnet escrow status</h1>
                    <span className="rounded-full border border-[#DDD6FE] bg-[#FAF7FF] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#7006B7]">
                      Solana
                    </span>
                  </div>
                  <a
                    className="mt-1 block max-w-[220px] truncate font-mono text-[10px] text-[#737373] hover:text-[#7006B7] hover:underline sm:max-w-md"
                    href={network.explorerAccountUrl(PROGRAM_ID.toBase58())}
                    target="_blank"
                    rel="noreferrer"
                    title={PROGRAM_ID.toBase58()}
                  >
                    Program {compactAddress(PROGRAM_ID.toBase58())}
                  </a>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 sm:justify-end">
                {lastRefreshed && (
                  <span className="text-[10px] text-[#737373]">
                    Updated {lastRefreshed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
                <button
                  type="button"
                  onClick={refresh}
                  disabled={isLoading}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-xs font-semibold text-[#525252] transition-colors hover:bg-[#F5F5F5] hover:text-[#171717] disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                  {isLoading ? 'Refreshing…' : 'Refresh'}
                </button>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-px bg-[#E5E5E5] sm:grid-cols-4">
              {statusItems.map((item) => (
                <div key={item.label} className="bg-white px-4 py-3.5" title={item.label === 'Wallet' ? currentAddress : undefined}>
                  <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#737373]">{item.label}</dt>
                  <dd className={`mt-1 truncate text-sm font-bold ${item.tone}`}>{item.value}</dd>
                </div>
              ))}
            </dl>

            {(chainError || legacyDataCleanupBlocked || confirmedSignature || actionError) && (
              <div className="space-y-2 px-4 py-3">
                {chainError && (
                  <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    Devnet read failed: {chainError}
                  </p>
                )}
                {legacyDataCleanupBlocked && (
                  <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    This browser blocked deletion of old prototype data. Clear this site&apos;s browser storage before sharing this device.
                  </p>
                )}
                {confirmedSignature && (
                  <p role="status" className="flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span className="min-w-0">
                      Transaction confirmed on Devnet:{' '}
                      <a
                        className="break-all font-mono hover:underline"
                        href={network.explorerTxUrl(confirmedSignature)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {confirmedSignature}
                      </a>
                    </span>
                  </p>
                )}
                {actionError && (
                  <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    Transaction was not confirmed: {actionError}
                  </p>
                )}
              </div>
            )}
          </section>

          {activeRole === 'merchant' && (
            <MerchantView
              orders={orders}
              setOrders={setOrders}
              currentNetwork={MVP_NETWORK}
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
              currentNetwork={MVP_NETWORK}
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
        <footer className="border-t border-[#E5E5E5] bg-white">
          <div className="mx-auto flex max-w-[1240px] flex-col items-center justify-between gap-2 px-4 py-5 text-center text-[11px] text-[#737373] sm:flex-row sm:px-6 sm:text-left">
            <span className="font-semibold text-[#171717]">Wegistics · Solana Devnet prototype</span>
            <span>Demo orders stay local. Only confirmed ledger state is shown as escrow state.</span>
          </div>
        </footer>
      </div>
    </AuthGate>
  );
}
