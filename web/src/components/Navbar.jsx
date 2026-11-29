import React from 'react';
import { NETWORKS } from '../config/networks';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';

export default function Navbar({ activeRole, setActiveRole, currentNetwork }) {
  const roles = [
    { id: 'merchant', label: '1. Merchant' },
    { id: 'buyer', label: '2. Buyer' },
    { id: 'logistics', label: '3. Logistics (Demo)' },
    { id: 'investor', label: '4. Investor (Demo)' },
    { id: 'ramp', label: '5. Fiat Ramp (Demo)' },
  ];

  const netConfig = NETWORKS[currentNetwork];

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
            {netConfig.name} &bull; prototype
          </span>
        </div>

        {/* MVP target is fixed until a second network has a verified adapter. */}
        <div className="flex items-center gap-3">
          <div className="flex items-center bg-[#F5F5F5] rounded-lg border border-[#E5E5E5] p-1">
            <label className="text-[10px] uppercase font-bold text-[#737373] px-2 hidden sm:inline">
              MVP target
            </label>
            <span className="bg-white border border-[#DDD6FE] text-xs font-bold text-[#171717] rounded-md px-2 py-1">
              {netConfig.name}
            </span>
          </div>

          <WalletMultiButton className="!h-9 !text-xs" />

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
