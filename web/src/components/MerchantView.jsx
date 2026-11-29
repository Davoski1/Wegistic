import React, { useState } from 'react';
import { PlusCircle, QrCode, ShieldCheck, ExternalLink } from 'lucide-react';
import { MVP_NETWORK, NETWORKS } from '../config/networks';

export default function MerchantView({ orders, setOrders, currentNetwork = MVP_NETWORK }) {
  const [itemTitle, setItemTitle] = useState('');
  const [amountNgn, setAmountNgn] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerAddress, setBuyerAddress] = useState('');
  const [linkingSealId, setLinkingSealId] = useState(null);
  const [manualSerial, setManualSerial] = useState('');
  const netConfig = NETWORKS[currentNetwork];

  const handleCreateOrder = (e) => {
    e.preventDefault();
    if (!itemTitle || !amountNgn) return;

    const ngn = parseFloat(amountNgn);
    const cryptoVal = currentNetwork === 'solana'
      ? (ngn / netConfig.fiatRate).toFixed(3)
      : (ngn / netConfig.fiatRate).toFixed(1);

    const deliveryFee = netConfig.defaultDeliveryFee;

    const newOrder = {
      id: `WEG-${Math.floor(1000 + Math.random() * 9000)}`,
      network: currentNetwork,
      itemTitle,
      amountNgn: ngn,
      cryptoAmount: parseFloat(cryptoVal),
      cryptoSymbol: netConfig.currency,
      amountXrp: parseFloat(cryptoVal), // Backwards compatibility
      deliveryFeeCrypto: deliveryFee,
      deliveryFeeXrp: deliveryFee,
      buyerPhone: buyerPhone || "+234 812 000 0000",
      buyerAddress: buyerAddress || "Lekki, Lagos",
      merchantName: "Lagos Merchant Hub",
      merchantAddress: '',
      riderName: "Pending Dispatch",
      sealLinked: false,
      sealSerial: null,
      status: "CREATED",
      escrowTxHash: null,
      escrowSequence: null,
      finishTxHash: null,
      vaultCollateralCrypto: parseFloat(cryptoVal) + deliveryFee,
      vaultCollateralXrp: parseFloat(cryptoVal) + deliveryFee,
      etaMinutes: 25,
    };

    setOrders([newOrder, ...orders]);
    setItemTitle('');
    setAmountNgn('');
    setBuyerPhone('');
    setBuyerAddress('');
  };

  const handleLinkSeal = (orderId) => {
    const prefix = currentNetwork === 'solana' ? 'SEAL-SOL' : 'SEAL-XRPL';
    const serial = manualSerial || `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;

    setOrders(orders.map(o => {
      if (o.id === orderId) {
        return {
          ...o,
          sealLinked: true,
          sealSerial: serial,
        };
      }
      return o;
    }));

    setLinkingSealId(null);
    setManualSerial('');
  };

  return (
    <div className="space-y-8">
      
      {/* Demo-only merchant overview */}
      <div className="bg-[#FAF7FF] border border-[#DDD6FE] rounded-2xl p-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-900 bg-amber-100 px-2.5 py-1 rounded-full border border-amber-300">
                Demo only
              </span>
              <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${netConfig.badgeColor}`}>
                Target: {netConfig.name}
              </span>
            </div>
            <h1 className="text-2xl font-bold text-[#171717] mt-2">Order creation prototype</h1>
            <p className="text-sm text-[#737373] mt-1 max-w-xl">
              Orders are stored only in this browser session. Checkout links do not share order data and cannot collect payment.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Form: Create Order */}
        <div className="lg:col-span-1 bg-[#F5F5F5] border border-[#E5E5E5] rounded-xl p-6 h-fit">
          <h2 className="text-base font-bold text-[#171717] mb-4 flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-[#7006B7]" />
            Step 1: Create a local demo order
          </h2>

          <form onSubmit={handleCreateOrder} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#171717] mb-1">Item Title</label>
              <input
                type="text"
                placeholder="e.g. Nike Dunks (Size 43)"
                value={itemTitle}
                onChange={(e) => setItemTitle(e.target.value)}
                className="w-full bg-white border border-[#E5E5E5] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#7006B7]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#171717] mb-1">Price (NGN)</label>
              <input
                type="number"
                placeholder="50000"
                value={amountNgn}
                onChange={(e) => setAmountNgn(e.target.value)}
                className="w-full bg-white border border-[#E5E5E5] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#7006B7]"
                required
              />
              {amountNgn && (
                <span className="text-[11px] text-[#7006B7] font-medium mt-1 block">
                      Illustrative estimate only: &asymp; {(amountNgn / netConfig.fiatRate).toFixed(1)} {netConfig.currency}
                </span>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#171717] mb-1">Customer Phone</label>
              <input
                type="text"
                placeholder="+234 812 000 0000"
                value={buyerPhone}
                onChange={(e) => setBuyerPhone(e.target.value)}
                className="w-full bg-white border border-[#E5E5E5] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#7006B7]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#171717] mb-1">Delivery Address</label>
              <textarea
                placeholder="Admiralty Way, Lekki Phase 1"
                rows={2}
                value={buyerAddress}
                onChange={(e) => setBuyerAddress(e.target.value)}
                className="w-full bg-white border border-[#E5E5E5] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#7006B7]"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-[#7006B7] hover:bg-[#8F0CD1] text-white py-2.5 rounded-lg text-sm font-semibold transition-all shadow-md flex items-center justify-center gap-2"
            >
              Create demo order (not payable)
            </button>
          </form>
        </div>

        {/* Orders Feed & Seal Management */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-base font-bold text-[#171717]">Local demo orders</h2>
            <span className="text-xs text-[#737373]">{orders.length} total orders</span>
          </div>

          <div className="space-y-3">
            {orders.map((order) => {
              const orderNet = NETWORKS[order.network || currentNetwork];
              const displayCrypto = order.cryptoAmount !== undefined ? order.cryptoAmount : order.amountXrp;
              const displaySymbol = order.cryptoSymbol || orderNet.currency;

              return (
                <div
                  key={order.id}
                  className="bg-white border border-[#E5E5E5] rounded-xl p-5 hover:border-[#DDD6FE] transition-all"
                >
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[#171717]">{order.itemTitle}</span>
                        <span className="font-mono text-xs text-[#737373]">({order.id})</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${orderNet.badgeColor}`}>
                          Demo &bull; {orderNet.name}
                        </span>
                      </div>
                      <div className="text-xs text-[#737373] mt-0.5">
                        ₦{order.amountNgn.toLocaleString()} &bull; {displayCrypto} {displaySymbol}
                      </div>
                    </div>

                    {/* Status Pill */}
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider ${
                      order.status === 'SETTLED'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : order.status === 'ESCROW_LOCKED' || order.status === 'IN_TRANSIT'
                        ? 'bg-[#F3E8FF] text-[#7006B7] border border-[#DDD6FE]'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}>
                      {order.status.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#737373] border-t border-[#E5E5E5] pt-3 mb-4">
                    <div>
                      <span className="font-semibold text-[#171717]">Destination:</span> {order.buyerAddress}
                    </div>
                    <div>
                      <span className="font-semibold text-[#171717]">Rider:</span> {order.riderName}
                    </div>
                  </div>

                  {/* Step 2: Seal Linking & Action Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    {!order.sealLinked ? (
                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        {linkingSealId === order.id ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              placeholder="Enter Seal Serial"
                              value={manualSerial}
                              onChange={(e) => setManualSerial(e.target.value)}
                              className="bg-[#F5F5F5] border border-[#E5E5E5] px-2 py-1 rounded text-xs"
                            />
                            <button
                              onClick={() => handleLinkSeal(order.id)}
                              className="bg-[#7006B7] text-white px-3 py-1 rounded text-xs font-semibold"
                            >
                              Save Seal
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setLinkingSealId(order.id)}
                            className="text-xs font-semibold text-[#7006B7] bg-[#F3E8FF] hover:bg-[#DDD6FE] px-3 py-1.5 rounded-lg border border-[#DDD6FE] flex items-center gap-1.5 transition-all"
                          >
                            <QrCode className="w-4 h-4" />
                            Add sample seal label (not provisioned)
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-xs text-[#10B981] font-semibold">
                        <ShieldCheck className="w-4 h-4" />
                        Sample seal label only: <span className="font-mono text-[#171717]">{order.sealSerial}</span>
                      </div>
                    )}

                    <span className="ml-auto text-xs text-amber-800">
                      Shareable buyer checkout is not implemented.
                    </span>
                  </div>

                  {order.escrowTxHash && (
                    <div className="mt-3 bg-[#FAF7FF] p-2 rounded text-[11px] font-mono text-[#7006B7] flex justify-between items-center">
                      <a
                        href={orderNet.explorerTxUrl(order.escrowTxHash)}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:underline flex items-center gap-1"
                      >
                        {orderNet.currency} Escrow Hash: {order.escrowTxHash.substring(0, 16)}...
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <span className="text-[10px] text-[#737373]">
                        Vault Underwritten: {displayCrypto} {displaySymbol}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

      </div>

    </div>
  );
}
