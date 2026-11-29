import React, { useState } from 'react';
import { Package, ShieldCheck } from 'lucide-react';
import { NETWORKS, MVP_NETWORK } from '../config/networks';

export default function BuyerView({ orders, currentNetwork = MVP_NETWORK }) {
  const [selectedOrderId, setSelectedOrderId] = useState(orders[0]?.id || '');
  const currentOrder = orders.find((order) => order.id === selectedOrderId) || orders[0];

  if (!currentOrder) {
    return <p className="text-sm text-[#737373]">No sample order is available.</p>;
  }

  const orderNet = NETWORKS[currentOrder.network || currentNetwork];
  const displayCrypto = currentOrder.cryptoAmount ?? currentOrder.amountXrp;
  const displaySymbol = currentOrder.cryptoSymbol || orderNet.currency;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {orders.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          <span className="text-xs font-semibold text-[#737373] whitespace-nowrap">Sample order:</span>
          {orders.map((order) => (
            <button
              key={order.id}
              onClick={() => setSelectedOrderId(order.id)}
              className={`text-xs px-3 py-1 rounded-full border transition-all ${
                currentOrder.id === order.id
                  ? 'bg-[#7006B7] text-white border-[#7006B7]'
                  : 'bg-white text-[#737373] border-[#E5E5E5]'
              }`}
            >
              {order.id}
            </button>
          ))}
        </div>
      )}

      <div className="bg-white border border-[#E5E5E5] rounded-2xl shadow-sm overflow-hidden">
        <div className="bg-[#FAF7FF] border-b border-[#DDD6FE] p-6 flex justify-between items-start gap-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-900 bg-amber-100 px-2.5 py-1 rounded-full border border-amber-300">
              Illustrative sample — not payable
            </span>
            <h1 className="text-2xl font-bold text-[#171717] mt-3">{currentOrder.itemTitle}</h1>
            <p className="text-xs text-[#737373] mt-1">Sample merchant: {currentOrder.merchantName}</p>
            <p className="text-xs text-[#737373] mt-1">Target network: {orderNet.name}</p>
          </div>
          <div className="text-right">
            <div className="text-xl font-bold text-[#171717]">₦{currentOrder.amountNgn.toLocaleString()}</div>
            <div className="text-xs text-[#7006B7] font-semibold">{displayCrypto} {displaySymbol} (illustrative)</div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="bg-[#F5F5F5] border border-[#E5E5E5] rounded-xl p-4 flex items-center gap-3">
            <Package className="w-5 h-5 text-[#737373]" />
            <div>
              <div className="text-xs font-semibold text-[#171717]">Sample order state</div>
              <div className="text-[11px] text-[#737373]">{currentOrder.status} — not verified on a ledger</div>
            </div>
          </div>

          <div className="border border-amber-300 bg-amber-50 rounded-xl p-5 space-y-3">
            <ShieldCheck className="w-7 h-7 text-amber-800 mx-auto" />
            <h2 className="text-base font-bold text-[#171717] text-center">Escrow is not connected</h2>
            <p className="text-xs text-amber-950 text-center">
              This prototype has no supported wallet-signing flow or verified order-bound escrow.
              Funding, QR scanning, release, and dispute actions are intentionally unavailable.
            </p>
            <button
              type="button"
              disabled
              className="w-full bg-gray-300 text-gray-700 py-3 rounded-lg text-sm font-semibold cursor-not-allowed"
            >
              Escrow unavailable — no funds will be requested
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
