import React, { useRef, useState } from 'react';
import { ArrowRight, ExternalLink, Lock, Package, PlusCircle, QrCode, ShieldCheck } from 'lucide-react';
import { MVP_NETWORK, NETWORKS } from '../config/networks';

export default function MerchantView({ orders = [], setOrders, currentNetwork = MVP_NETWORK }) {
  const [itemTitle, setItemTitle] = useState('');
  const [amountNgn, setAmountNgn] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerAddress, setBuyerAddress] = useState('');
  const [linkingSealId, setLinkingSealId] = useState(null);
  const [manualSerial, setManualSerial] = useState('');
  const itemTitleRef = useRef(null);
  const netConfig = NETWORKS[currentNetwork];

  const handleCreateOrder = (event) => {
    event.preventDefault();
    const ngn = parseFloat(amountNgn);
    if (!itemTitle.trim() || !Number.isFinite(ngn) || ngn <= 0) return;

    const cryptoValue = currentNetwork === 'solana'
      ? Number((ngn / netConfig.fiatRate).toFixed(3))
      : Number((ngn / netConfig.fiatRate).toFixed(1));
    const deliveryFee = netConfig.defaultDeliveryFee;

    const newOrder = {
      id: `WEG-${Math.floor(1000 + Math.random() * 9000)}`,
      network: currentNetwork,
      itemTitle: itemTitle.trim(),
      amountNgn: ngn,
      cryptoAmount: cryptoValue,
      cryptoSymbol: netConfig.currency,
      amountXrp: cryptoValue,
      deliveryFeeCrypto: deliveryFee,
      deliveryFeeXrp: deliveryFee,
      buyerPhone: buyerPhone.trim(),
      buyerAddress: buyerAddress.trim(),
      merchantName: 'Lagos Merchant Hub',
      merchantAddress: '',
      riderName: 'Pending dispatch',
      sealLinked: false,
      sealSerial: null,
      status: 'CREATED',
      escrowTxHash: null,
      escrowSequence: null,
      finishTxHash: null,
      vaultCollateralCrypto: cryptoValue + deliveryFee,
      vaultCollateralXrp: cryptoValue + deliveryFee,
      etaMinutes: 25,
    };

    setOrders((previous) => [newOrder, ...previous]);
    setItemTitle('');
    setAmountNgn('');
    setBuyerPhone('');
    setBuyerAddress('');
  };

  const handleLinkSeal = (orderId) => {
    const prefix = currentNetwork === 'solana' ? 'SEAL-SOL' : 'SEAL-XRPL';
    const serial = manualSerial.trim() || `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;

    setOrders((previous) => previous.map((order) => (
      order.id === orderId
        ? { ...order, sealLinked: true, sealSerial: serial }
        : order
    )));
    setLinkingSealId(null);
    setManualSerial('');
  };

  const focusOrderForm = () => itemTitleRef.current?.focus();

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl border border-[#E5E5E5] border-l-4 border-l-[#7006B7] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#7006B7]">
              <Package className="h-3.5 w-3.5" />
              Merchant workspace
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-[#171717] sm:text-[28px]">Create a delivery order</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#737373]">
              Prepare a local demo order and attach a sample seal label. No payment is collected.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              Demo only
            </span>
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] font-bold ${netConfig.badgeColor}`}>
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {netConfig.shortName}
            </span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-[#E5E5E5] bg-white p-5 shadow-sm lg:col-span-5" aria-labelledby="create-order-heading">
          <div className="mb-5 flex items-start gap-3">
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#F3E8FF] text-xs font-bold text-[#7006B7]">01</div>
            <div>
              <h3 id="create-order-heading" className="text-base font-bold text-[#171717]">Create a local demo order</h3>
              <p className="mt-1 text-xs text-[#737373]">Add the item and delivery details.</p>
            </div>
          </div>

          <form onSubmit={handleCreateOrder} className="space-y-4">
            <div>
              <label htmlFor="item-title" className="mb-1.5 block text-xs font-semibold text-[#171717]">Item title</label>
              <input
                ref={itemTitleRef}
                id="item-title"
                type="text"
                placeholder="e.g. Nike Dunks (Size 43)"
                value={itemTitle}
                onChange={(event) => setItemTitle(event.target.value)}
                className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-2.5 text-sm text-[#171717] outline-none transition-colors placeholder:text-[#A3A3A3] focus:border-[#7006B7] focus:ring-2 focus:ring-[#F3E8FF]"
                required
              />
            </div>

            <div>
              <label htmlFor="item-price" className="mb-1.5 block text-xs font-semibold text-[#171717]">Price (NGN)</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#737373]">₦</span>
                <input
                  id="item-price"
                  type="number"
                  min="1"
                  step="1"
                  placeholder="50000"
                  value={amountNgn}
                  onChange={(event) => setAmountNgn(event.target.value)}
                  className="w-full rounded-lg border border-[#E5E5E5] bg-white py-2.5 pl-7 pr-3 text-sm text-[#171717] outline-none transition-colors placeholder:text-[#A3A3A3] focus:border-[#7006B7] focus:ring-2 focus:ring-[#F3E8FF]"
                  required
                />
              </div>
              {amountNgn && (
                <p className="mt-1.5 text-[11px] font-medium text-[#7006B7]">
                  Illustrative estimate: ≈ {(Number(amountNgn) / netConfig.fiatRate).toFixed(1)} {netConfig.currency}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="customer-phone" className="mb-1.5 block text-xs font-semibold text-[#171717]">Customer phone</label>
              <input
                id="customer-phone"
                type="tel"
                placeholder="+234 812 000 0000"
                value={buyerPhone}
                onChange={(event) => setBuyerPhone(event.target.value)}
                className="w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-2.5 text-sm text-[#171717] outline-none transition-colors placeholder:text-[#A3A3A3] focus:border-[#7006B7] focus:ring-2 focus:ring-[#F3E8FF]"
              />
            </div>

            <div>
              <label htmlFor="delivery-address" className="mb-1.5 block text-xs font-semibold text-[#171717]">Delivery address</label>
              <textarea
                id="delivery-address"
                placeholder="Admiralty Way, Lekki Phase 1"
                rows={2}
                value={buyerAddress}
                onChange={(event) => setBuyerAddress(event.target.value)}
                className="w-full resize-none rounded-lg border border-[#E5E5E5] bg-white px-3 py-2.5 text-sm text-[#171717] outline-none transition-colors placeholder:text-[#A3A3A3] focus:border-[#7006B7] focus:ring-2 focus:ring-[#F3E8FF]"
              />
            </div>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#7006B7] px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#550592]"
            >
              <PlusCircle className="h-4 w-4" />
              Create demo order
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-5 flex items-start gap-2 rounded-xl bg-[#FAFAFA] p-3 text-[11px] leading-relaxed text-[#737373]">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>Stored only in this browser session. Checkout links and payments are not enabled.</span>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-[#E5E5E5] bg-white shadow-sm lg:col-span-7" aria-labelledby="demo-orders-heading">
          <div className="flex items-center justify-between gap-4 border-b border-[#F0F0F0] px-5 py-4">
            <div>
              <h3 id="demo-orders-heading" className="text-base font-bold text-[#171717]">Demo orders</h3>
              <p className="mt-1 text-xs text-[#737373]">Local drafts · checkout unavailable</p>
            </div>
            <span className="rounded-full border border-[#E5E5E5] bg-[#FAFAFA] px-2.5 py-1 text-xs font-bold text-[#525252]">{orders.length}</span>
          </div>

          {orders.length === 0 ? (
            <div className="flex min-h-[370px] flex-col items-center justify-center px-6 py-10 text-center">
              <div className="mb-5 grid h-14 w-14 place-items-center rounded-2xl border border-[#DDD6FE] bg-[#FAF7FF] text-[#7006B7]">
                <Package className="h-6 w-6" />
              </div>
              <h4 className="text-base font-bold text-[#171717]">No demo orders yet</h4>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#737373]">
                Create an order to see its delivery details and add a sample tamper-seal label.
              </p>
              <button
                type="button"
                onClick={focusOrderForm}
                className="mt-5 inline-flex items-center gap-2 rounded-lg border border-[#DDD6FE] bg-[#F3E8FF] px-4 py-2.5 text-xs font-semibold text-[#7006B7] transition-colors hover:bg-[#DDD6FE]"
              >
                <PlusCircle className="h-4 w-4" />
                Create your first order
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#E5E5E5]">
              {orders.map((order) => {
                const orderNet = NETWORKS[order.network || currentNetwork] || netConfig;
                const displayCrypto = order.cryptoAmount ?? order.amountXrp ?? '—';
                const displaySymbol = order.cryptoSymbol || orderNet.currency;
                const statusLabel = order.status?.replaceAll('_', ' ') || 'Created';

                return (
                  <article key={order.id} className="p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-bold text-[#171717]">{order.itemTitle}</h4>
                          <span className="font-mono text-[11px] text-[#737373]">{order.id}</span>
                        </div>
                        <p className="mt-1 text-xs text-[#737373]">
                          ₦{order.amountNgn.toLocaleString()} · {displayCrypto} {displaySymbol} illustrative
                        </p>
                      </div>
                      <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                        order.status === 'SETTLED'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : order.status === 'ESCROW_LOCKED' || order.status === 'IN_TRANSIT'
                            ? 'border-[#DDD6FE] bg-[#F3E8FF] text-[#7006B7]'
                            : 'border-amber-200 bg-amber-50 text-amber-800'
                      }`}>
                        {statusLabel}
                      </span>
                    </div>

                    <dl className="mt-4 grid grid-cols-1 gap-3 rounded-xl bg-[#FAFAFA] p-3 text-xs sm:grid-cols-2">
                      <div>
                        <dt className="font-semibold text-[#171717]">Destination</dt>
                        <dd className="mt-0.5 text-[#737373]">{order.buyerAddress || 'Not provided'}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-[#171717]">Rider</dt>
                        <dd className="mt-0.5 text-[#737373]">{order.riderName || 'Pending dispatch'}</dd>
                      </div>
                    </dl>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      {!order.sealLinked ? (
                        linkingSealId === order.id ? (
                          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                            <input
                              type="text"
                              autoFocus
                              placeholder="SEAL-SOL-0000"
                              aria-label="Seal serial"
                              value={manualSerial}
                              onChange={(event) => setManualSerial(event.target.value)}
                              className="w-full rounded-lg border border-[#E5E5E5] bg-[#FAFAFA] px-3 py-2 font-mono text-xs outline-none focus:border-[#7006B7] focus:ring-2 focus:ring-[#F3E8FF] sm:w-40"
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => handleLinkSeal(order.id)}
                                className="flex-1 rounded-lg bg-[#7006B7] px-3 py-2 text-xs font-semibold text-white hover:bg-[#550592]"
                              >
                                Save seal
                              </button>
                              <button
                                type="button"
                                onClick={() => { setLinkingSealId(null); setManualSerial(''); }}
                                className="rounded-lg border border-[#E5E5E5] px-3 py-2 text-xs font-semibold text-[#737373] hover:bg-[#FAFAFA]"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setLinkingSealId(order.id)}
                            className="inline-flex items-center gap-2 rounded-lg border border-[#DDD6FE] bg-[#F3E8FF] px-3 py-2 text-xs font-semibold text-[#7006B7] transition-colors hover:bg-[#DDD6FE]"
                          >
                            <QrCode className="h-4 w-4" />
                            Add sample seal
                          </button>
                        )
                      ) : (
                        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
                          <ShieldCheck className="h-4 w-4" />
                          Sample seal: <span className="font-mono text-[#171717]">{order.sealSerial}</span>
                        </div>
                      )}
                      <span className="text-[10px] font-medium text-amber-700">Sample label only · not provisioned on-chain</span>
                    </div>

                    {order.escrowTxHash && (
                      <a
                        href={orderNet.explorerTxUrl(order.escrowTxHash)}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-[#DDD6FE] bg-[#FAF7FF] px-3 py-2 font-mono text-[11px] text-[#7006B7] hover:bg-[#F3E8FF]"
                      >
                        <span className="truncate">{orderNet.currency} escrow · {order.escrowTxHash.slice(0, 18)}…</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      </a>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
