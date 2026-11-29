import React from 'react';
import { NETWORKS } from '../config/networks';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';

const roles = [
  { id: 'merchant', label: 'Merchant' },
  { id: 'buyer', label: 'Buyer' },
];

export default function Navbar({ activeRole, setActiveRole, currentNetwork }) {
  const netConfig = NETWORKS[currentNetwork];

  return (
    <header className="sticky top-0 z-50 border-b border-[#E5E5E5] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-6">
        <div className="flex shrink-0 items-center gap-2.5">
          <img src="./logo.png" alt="" className="h-8 w-8 object-contain" />
          <div className="leading-none">
            <div className="font-wordmark text-[22px] tracking-[0.16em] text-[#171717]">TELXI</div>
            <div className="mt-1 text-[9px] font-bold uppercase tracking-[0.22em] text-[#7006B7]">Wegistics</div>
          </div>
        </div>

        <div className="hidden items-center gap-2 rounded-full border border-[#DDD6FE] bg-[#FAF7FF] px-3 py-1.5 text-[11px] font-semibold text-[#550592] sm:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-[#8F0CD1]" />
          {netConfig.shortName}
          <span className="rounded-full bg-white px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#737373]">MVP</span>
        </div>

        <WalletMultiButton className="!h-9 ml-auto !rounded-lg !border !border-[#DDD6FE] !bg-[#F3E8FF] !px-3 !text-xs !font-semibold !text-[#7006B7] shadow-none transition-colors hover:!bg-[#DDD6FE] sm:!h-10 sm:!ml-0" />

        <nav
          aria-label="Workspace"
          className="order-last flex w-full rounded-xl border border-[#E5E5E5] bg-[#F5F5F5] p-1 sm:order-none sm:ml-auto sm:w-auto"
        >
          {roles.map((role) => {
            const isActive = activeRole === role.id;
            return (
              <button
                key={role.id}
                type="button"
                onClick={() => setActiveRole(role.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex-1 rounded-lg px-4 py-2 text-xs font-semibold transition-colors sm:flex-none ${
                  isActive
                    ? 'bg-[#7006B7] text-white shadow-sm'
                    : 'text-[#737373] hover:bg-white hover:text-[#171717]'
                }`}
              >
                {role.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
