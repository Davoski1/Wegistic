import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import MerchantView from './components/MerchantView';
import BuyerView from './components/BuyerView';
import LogisticsView from './components/LogisticsView';
import InvestorView from './components/InvestorView';
import RampView from './components/RampView';
import { initialOrders, initialVault } from './services/mockData';
import { NETWORKS, DEFAULT_NETWORK } from './config/networks';

export default function App() {
  const [activeRole, setActiveRole] = useState('merchant');
  
  const [currentNetwork, setCurrentNetwork] = useState(() => {
    return localStorage.getItem('wegistics_network') || DEFAULT_NETWORK;
  });

  const [orders, setOrders] = useState(() => {
    try {
      const saved = localStorage.getItem('wegistics_orders');
      return saved ? JSON.parse(saved) : initialOrders;
    } catch {
      return initialOrders;
    }
  });

  const [vault, setVault] = useState(initialVault);

  const [merchantWallet, setMerchantWallet] = useState(() => {
    try {
      const saved = localStorage.getItem('wegistics_merchant_wallet');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [buyerWallet, setBuyerWallet] = useState(() => {
    try {
      const saved = localStorage.getItem('wegistics_buyer_wallet');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    localStorage.setItem('wegistics_network', currentNetwork);
  }, [currentNetwork]);

  useEffect(() => {
    localStorage.setItem('wegistics_orders', JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    if (merchantWallet) {
      const { address, balance, network } = merchantWallet;
      localStorage.setItem('wegistics_merchant_wallet', JSON.stringify({ address, balance, network }));
    } else {
      localStorage.removeItem('wegistics_merchant_wallet');
    }
  }, [merchantWallet]);

  useEffect(() => {
    if (buyerWallet) {
      const { address, balance, network } = buyerWallet;
      localStorage.setItem('wegistics_buyer_wallet', JSON.stringify({ address, balance, network }));
    } else {
      localStorage.removeItem('wegistics_buyer_wallet');
    }
  }, [buyerWallet]);

  const activeNetConfig = NETWORKS[currentNetwork] || NETWORKS.solana;

  return (
    <div className="min-h-screen bg-white text-[#171717] flex flex-col font-sans">
      <Navbar
        activeRole={activeRole}
        setActiveRole={setActiveRole}
        currentNetwork={currentNetwork}
        setCurrentNetwork={setCurrentNetwork}
      />

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-6 py-8">
        {activeRole === 'merchant' && (
          <MerchantView
            orders={orders}
            setOrders={setOrders}
            merchantWallet={merchantWallet}
            setMerchantWallet={setMerchantWallet}
            currentNetwork={currentNetwork}
          />
        )}
        {activeRole === 'buyer' && (
          <BuyerView
            orders={orders}
            setOrders={setOrders}
            buyerWallet={buyerWallet}
            setBuyerWallet={setBuyerWallet}
            currentNetwork={currentNetwork}
          />
        )}
        {activeRole === 'logistics' && (
          <LogisticsView vault={vault} setVault={setVault} orders={orders} currentNetwork={currentNetwork} />
        )}
        {activeRole === 'investor' && (
          <InvestorView vault={vault} setVault={setVault} currentNetwork={currentNetwork} />
        )}
        {activeRole === 'ramp' && (
          <RampView currentNetwork={currentNetwork} merchantWallet={merchantWallet} />
        )}
      </main>

      <footer className="border-t border-[#E5E5E5] py-6 bg-[#F5F5F5]">
        <div className="max-w-[1200px] mx-auto px-6 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-[#737373]">
          <div>
            <span className="font-bold text-[#171717]">Wegistics Protocol</span> &bull; Multi-Chain Physical Handover Escrows & DePIN RWA
          </div>
          <div className="flex gap-4 font-mono text-[11px] items-center">
            <span>Network: <strong className="text-[#171717]">{activeNetConfig.name}</strong></span>
            <span className="text-[#10B981]">&bull; Consensus: {activeNetConfig.consensusTime}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
