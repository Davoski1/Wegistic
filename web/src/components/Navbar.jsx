import React from 'react';
import { ShieldCheck, ArrowRight, ExternalLink } from 'lucide-react';
import { NETWORKS } from '../config/networks';

export default function Navbar({ activeRole, setActiveRole, currentNetwork, setCurrentNetwork }) {
  const roles = [
    { id: 'merchant', label: '1. Merchant' },
    { id: 'buyer', label: '2. Buyer' },
    { id: 'logistics', label: '3. Logistics Fleet' },
    { id: 'investor', label: '4. Investor (DePIN Yield)' },
    { id: 'ramp', label: '5. Bank Off-Ramp (₦)' },
  ];

  const netConfig = NETWORKS[currentNetwork] || NETWORKS.solana;

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-[#E5E5E5]">
      <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-4">
        
        {/* Brand Group */}
        <div className="flex items-center gap-2.5">
          <img src="./logo.png" alt="Telxi Logo" className="w-7 h-7 object-contain" />
          <span className="font-wordmark text-2xl tracking-widest text-[#171717] leading-none mt-0.5">TELXI</span>
          <div className="h-4 w-[1px] bg-[#E5E5E5] mx-0.5" />
          <span className="text-xs font-bold uppercase tracking-widest text-[#7006B7]">
            WEGISTICS
          </span>
          <span className={`hidden lg:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${netConfig.badgeColor}`}>
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
            {netConfig.name} &bull; DePIN RWA
          </span>
        </div>

        {/* Network Switcher & Role Navigation Pills */}
        <div className="flex items-center gap-3">
          
          {/* Multi-Network Switcher */}
          <div className="flex items-center bg-[#F5F5F5] rounded-lg border border-[#E5E5E5] p-1">
            <label className="text-[10px] uppercase font-bold text-[#737373] px-2 hidden sm:inline">
              Network
            </label>
            <select
              value={currentNetwork}
              onChange={(e) => setCurrentNetwork(e.target.value)}
              className="bg-white border border-[#DDD6FE] text-xs font-bold text-[#171717] rounded-md px-2 py-1 focus:outline-none cursor-pointer shadow-sm"
            >
              <option value="solana">🟣 Solana Devnet (SOL)</option>
              <option value="xrpl">🔷 XRP Ledger (XRP)</option>
            </select>
          </div>

          {/* Role Navigation Pills */}
          <div className="flex items-center bg-[#F5F5F5] p-1 rounded-lg border border-[#E5E5E5] overflow-x-auto">
            {roles.map((r) => {
              const isActive = activeRole === r.id;
              return (
                <button
                  key={r.id}
                  onClick={() => setActiveRole(r.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all whitespace-nowrap ${
                    isActive
                      ? 'bg-[#7006B7] text-white shadow-sm'
                      : 'text-[#737373] hover:text-[#171717]'
                  }`}
                >
                  {r.label}
                </button>
              );
            })}
          </div>

        </div>

      </div>
    </header>
  );
}
