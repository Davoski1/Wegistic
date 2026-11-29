import React, { useState } from 'react';
import Navbar from './components/Navbar';
import MerchantView from './components/MerchantView';
import BuyerView from './components/BuyerView';
import LogisticsView from './components/LogisticsView';
import InvestorView from './components/InvestorView';
import RampView from './components/RampView';
import { initialOrders, initialVault } from './services/mockData';
import { MVP_NETWORK, NETWORKS } from './config/networks';
import AuthGate from './components/AuthGate';

export default function App() {
  const [activeRole, setActiveRole] = useState('merchant');
  const [orders, setOrders] = useState(initialOrders);
  const [vault, setVault] = useState(initialVault);
  const [legacyDataCleanupBlocked] = useState(() => {
    try {
      ['wegistics_orders', 'wegistics_merchant_wallet', 'wegistics_buyer_wallet', 'wegistics_network']
        .forEach((key) => localStorage.removeItem(key));
      return false;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'SecurityError') {
        return true;
      }
      throw error;
    }
  });
  const activeNetConfig = NETWORKS[MVP_NETWORK];

  return (
    <AuthGate>
    <div className="min-h-screen bg-white text-[#171717] flex flex-col font-sans">
      <Navbar activeRole={activeRole} setActiveRole={setActiveRole} currentNetwork={MVP_NETWORK} />

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-6 py-8">
        <div role="status" className="mb-6 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <strong>Prototype only:</strong> displayed orders and financial metrics are sample data.
          Escrow, settlement, vault balances, rider telemetry, and fiat transfers are not live.
          No funds move in this application.
        </div>
        {legacyDataCleanupBlocked && (
          <div role="alert" className="mb-6 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
            This browser blocked deletion of old prototype data. Clear this site's browser storage before sharing this device.
          </div>
        )}
        {activeRole === 'merchant' && (
          <MerchantView orders={orders} setOrders={setOrders} currentNetwork={MVP_NETWORK} />
        )}
        {activeRole === 'buyer' && (
          <BuyerView orders={orders} currentNetwork={MVP_NETWORK} />
        )}
        {activeRole === 'logistics' && (
          <LogisticsView vault={vault} setVault={setVault} orders={orders} currentNetwork={MVP_NETWORK} />
        )}
        {activeRole === 'investor' && (
          <InvestorView setVault={setVault} currentNetwork={MVP_NETWORK} />
        )}
        {activeRole === 'ramp' && <RampView currentNetwork={MVP_NETWORK} />}
      </main>

      <footer className="border-t border-[#E5E5E5] py-6 bg-[#F5F5F5]">
        <div className="max-w-[1200px] mx-auto px-6 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-[#737373]">
          <div>
            <span className="font-bold text-[#171717]">Wegistics Prototype</span> &bull; Solana Devnet target; no live escrow
          </div>
          <div className="flex gap-4 font-mono text-[11px] items-center">
            <span>Target network: <strong className="text-[#171717]">{activeNetConfig.name}</strong></span>
            <span className="text-amber-700">&bull; Not connected</span>
          </div>
        </div>
      </footer>
    </div>
    </AuthGate>
  );
}
