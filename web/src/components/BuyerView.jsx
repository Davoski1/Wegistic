import React, { useState } from 'react';
import { Lock, Package, ShieldCheck } from 'lucide-react';
import { NETWORKS, MVP_NETWORK } from '../config/networks';

export default function BuyerView({ orders = [], currentNetwork = MVP_NETWORK }) {
  const [selectedOrderId, setSelectedOrderId] = useState(orders[0]?.id || '');
  const currentOrder = orders.find((order) => order.id === selectedOrderId) || orders[0];

  if (!currentOrder) {
    return (
      <section className="flex min-h-[360px] flex-col items-center justify-center rounded-2xl border border-[#E5E5E5] bg-white px-6 py-12 text-center shadow-sm">
        <div className="mb-5 grid h-14 w-14 place-items-center rounded-2xl border border-[#DDD6FE] bg-[#FAF7FF] text-[#7006B7]">
          <Package className="h-6 w-6" />
        </div>
        <h2 className="text-base font-bold text-[#171717]">No demo order available</h2>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#737373]">
          Create a local order in the Merchant workspace before previewing the buyer flow.
        </p>
      </section>
    );
  }

  const orderNet = NETWORKS[currentOrder.network || currentNetwork];
  const displayCrypto = currentOrder.cryptoAmount ?? currentOrder.amountXrp;
  const displaySymbol = currentOrder.cryptoSymbol || orderNet.currency;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {orders.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="shrink-0 text-xs font-semibold text-[#737373]">Demo order</span>
          {orders.map((order) => (
            <button
              key={order.id}
              type="button"
              onClick={() => setSelectedOrderId(order.id)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                currentOrder.id === order.id
                  ? 'border-[#7006B7] bg-[#7006B7] text-white'
                  : 'border-[#E5E5E5] bg-white text-[#737373] hover:border-[#DDD6FE] hover:text-[#7006B7]'
              }`}
            >
              {order.id}
            </button>
          ))}
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-[#E5E5E5] bg-white shadow-sm">
        <div className="border-b border-[#DDD6FE] bg-[#FAF7FF] p-5 sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-800">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                Illustrative sample · not payable
              </span>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#171717]">{currentOrder.itemTitle}</h2>
              <p className="mt-2 text-xs text-[#737373]">{currentOrder.merchantName} · {orderNet.shortName}</p>
            </div>
            <div className="sm:text-right">
              <div className="text-xl font-bold text-[#171717]">₦{currentOrder.amountNgn.toLocaleString()}</div>
              <div className="mt-1 text-xs font-semibold text-[#7006B7]">{displayCrypto} {displaySymbol} illustrative</div>
            </div>
          </div>
        </div>

        <div className="space-y-5 p-5 sm:p-6">
          <div className="flex items-center gap-3 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-4">
            <Package className="h-5 w-5 shrink-0 text-[#737373]" />
            <div>
              <div className="text-xs font-semibold text-[#171717]">Sample order state</div>
              <div className="mt-0.5 text-[11px] text-[#737373]">{currentOrder.status} · not verified on a ledger</div>
            </div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-center">
            <ShieldCheck className="mx-auto h-7 w-7 text-amber-800" />
            <h3 className="mt-3 text-base font-bold text-[#171717]">Escrow is not connected</h3>
            <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-amber-950">
              This prototype has no supported wallet-signing flow or verified order-bound escrow.
              Funding, QR scanning, release, and dispute actions are intentionally unavailable.
            </p>
            <button
              type="button"
              disabled
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#E5E5E5] px-4 py-3 text-sm font-semibold text-[#737373] cursor-not-allowed"
            >
              <Lock className="h-4 w-4" />
              Escrow unavailable · no funds will be requested
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
