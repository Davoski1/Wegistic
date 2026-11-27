import React, { useState } from 'react';
import { ArrowDownUp, Building2, CheckCircle2, ArrowUpRight, ArrowDownLeft, ShieldCheck, Zap, RefreshCw, ExternalLink } from 'lucide-react';
import { NETWORKS } from '../config/networks';

const NIGERIAN_BANKS = [
  'Moniepoint MFB',
  'OPay Digital Services',
  'Kuda Bank',
  'Guaranty Trust Bank (GTBank)',
  'Access Bank',
  'Zenith Bank',
  'United Bank for Africa (UBA)',
  'First Bank of Nigeria',
];

const INITIAL_RAMP_TXS = [
  {
    id: 'RAMP-9021',
    type: 'OFF_RAMP',
    cryptoAmount: 0.5,
    cryptoSymbol: 'SOL',
    fiatAmount: 140000,
    bankName: 'Moniepoint MFB',
    accountMask: '**** 4912',
    accountName: 'Ibrahim S. Logistics',
    status: 'COMPLETED',
    txHash: '4kL8wP1mN9qR2eW3zA4bC5dE6fG7hI8jK9mL0nO1pQ2r',
    timestamp: '15 mins ago',
  },
  {
    id: 'RAMP-8840',
    type: 'ON_RAMP',
    cryptoAmount: 1.0,
    cryptoSymbol: 'SOL',
    fiatAmount: 280000,
    bankName: 'GTBank',
    accountMask: '**** 8831',
    accountName: 'Lagos Merchant Hub',
    status: 'COMPLETED',
    txHash: '7vW9xY1zA3bC5dE7fG9hI1jK3mL5nO7pQ9rS1tU3vW5',
    timestamp: '2 hours ago',
  },
  {
    id: 'RAMP-8210',
    type: 'OFF_RAMP',
    cryptoAmount: 25.0,
    cryptoSymbol: 'XRP',
    fiatAmount: 35000,
    bankName: 'Kuda Bank',
    accountMask: '**** 1024',
    accountName: 'KicksLagos Hub',
    status: 'COMPLETED',
    txHash: '9E4A1B54F20E648937D1A25B741E0947B89C942D8E',
    timestamp: 'Yesterday',
  },
];

export default function RampView({ currentNetwork = 'solana', merchantWallet }) {
  const [mode, setMode] = useState('offramp'); // 'offramp' (crypto -> fiat) or 'onramp' (fiat -> crypto)
  const [selectedAsset, setSelectedAsset] = useState(currentNetwork === 'xrpl' ? 'xrpl' : 'solana');
  const [amountInput, setAmountInput] = useState('');
  const [bankName, setBankName] = useState('Moniepoint MFB');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [successReceipt, setSuccessReceipt] = useState(null);
  const [txs, setTxs] = useState(INITIAL_RAMP_TXS);

  const activeNet = NETWORKS[selectedAsset] || NETWORKS.solana;
  const rate = activeNet.fiatRate;

  // Auto-fill account name when 10 digits are typed
  const handleAccountNumberChange = (val) => {
    setAccountNumber(val);
    if (val.length === 10) {
      setAccountName('Verified: ' + (merchantWallet ? 'Lagos Merchant Hub' : 'Adewale Ibrahim'));
    } else {
      setAccountName('');
    }
  };

  // Convert calculations
  const calculateOutput = () => {
    const num = parseFloat(amountInput);
    if (!num || isNaN(num)) return 0;
    if (mode === 'offramp') {
      // Input is crypto, output is NGN
      return (num * rate).toLocaleString();
    } else {
      // Input is NGN, output is crypto
      return (num / rate).toFixed(selectedAsset === 'solana' ? 3 : 1);
    }
  };

  const handleExecuteRamp = (e) => {
    e.preventDefault();
    if (!amountInput || parseFloat(amountInput) <= 0) return;

    setIsProcessing(true);
    setSuccessReceipt(null);

    setTimeout(() => {
      const isOfframp = mode === 'offramp';
      const numInput = parseFloat(amountInput);
      const cryptoVal = isOfframp ? numInput : (numInput / rate);
      const fiatVal = isOfframp ? (numInput * rate) : numInput;
      const fakeTxHash = Array.from({ length: 44 }, () => Math.floor(Math.random() * 16).toString(16)).join('');

      const newReceipt = {
        id: `RAMP-${Math.floor(1000 + Math.random() * 9000)}`,
        type: isOfframp ? 'OFF_RAMP' : 'ON_RAMP',
        cryptoAmount: parseFloat(cryptoVal.toFixed(3)),
        cryptoSymbol: activeNet.currency,
        fiatAmount: Math.round(fiatVal),
        bankName: isOfframp ? bankName : 'YellowCard / Providus Gateway',
        accountMask: isOfframp ? `**** ${accountNumber.slice(-4) || '7102'}` : 'Virtual NGN Account',
        accountName: accountName || 'Verified Account',
        status: 'COMPLETED',
        txHash: fakeTxHash,
        timestamp: 'Just now',
        sessionRef: `NIBSS-REV-${Math.floor(10000000 + Math.random() * 90000000)}`,
      };

      setTxs([newReceipt, ...txs]);
      setSuccessReceipt(newReceipt);
      setIsProcessing(false);
      setAmountInput('');
    }, 1400);
  };

  return (
    <div className="space-y-8">

      {/* Header Banner */}
      <div className="bg-[#FAF7FF] border border-[#DDD6FE] rounded-2xl p-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#7006B7] bg-[#F3E8FF] px-2.5 py-1 rounded-full border border-[#DDD6FE]">
                Fiat Gateway
              </span>
              <span className="text-[11px] font-semibold text-[#10B981] bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                Live African Rails &bull; NIBSS Instant
              </span>
            </div>
            <h1 className="text-2xl font-bold text-[#171717] mt-2">Naira (NGN) On/Off-Ramp Portal</h1>
            <p className="text-sm text-[#737373] mt-1 max-w-xl">
              Convert crypto settlements directly into Nigerian Naira across all commercial banks and mobile money, or fund your escrow wallet with instant local bank transfers.
            </p>
          </div>

          <div className="bg-white border border-[#DDD6FE] p-3 rounded-xl shadow-sm text-right min-w-[220px]">
            <span className="text-[11px] font-semibold text-[#737373] block">Live Exchange Rate</span>
            <div className="text-sm font-bold text-[#7006B7]">
              1 {activeNet.currency} = ₦{rate.toLocaleString()} NGN
            </div>
            <span className="text-[10px] text-[#10B981] font-semibold">&bull; 0.5% Liquidity Take-Rate</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* Ramp Exchange Card */}
        <div className="lg:col-span-1 bg-white border border-[#E5E5E5] rounded-2xl p-6 shadow-sm h-fit space-y-5">
          
          {/* Mode Switch Tabs */}
          <div className="grid grid-cols-2 p-1 bg-[#F5F5F5] rounded-xl border border-[#E5E5E5]">
            <button
              onClick={() => { setMode('offramp'); setSuccessReceipt(null); }}
              className={`py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                mode === 'offramp'
                  ? 'bg-[#7006B7] text-white shadow-sm'
                  : 'text-[#737373] hover:text-[#171717]'
              }`}
            >
              <ArrowUpRight className="w-4 h-4" />
              Off-Ramp (To Bank)
            </button>
            <button
              onClick={() => { setMode('onramp'); setSuccessReceipt(null); }}
              className={`py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                mode === 'onramp'
                  ? 'bg-[#7006B7] text-white shadow-sm'
                  : 'text-[#737373] hover:text-[#171717]'
              }`}
            >
              <ArrowDownLeft className="w-4 h-4" />
              On-Ramp (Buy Crypto)
            </button>
          </div>

          {/* Asset Switcher */}
          <div>
            <label className="block text-xs font-semibold text-[#171717] mb-1.5">Select Settlement Asset</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSelectedAsset('solana')}
                className={`p-2.5 rounded-lg border text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                  selectedAsset === 'solana'
                    ? 'border-[#14F195] bg-[#14F195]/10 text-[#0FB670]'
                    : 'border-[#E5E5E5] text-[#737373] hover:border-[#171717]'
                }`}
              >
                🟣 Solana (SOL)
              </button>
              <button
                type="button"
                onClick={() => setSelectedAsset('xrpl')}
                className={`p-2.5 rounded-lg border text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                  selectedAsset === 'xrpl'
                    ? 'border-[#7006B7] bg-[#F3E8FF] text-[#7006B7]'
                    : 'border-[#E5E5E5] text-[#737373] hover:border-[#171717]'
                }`}
              >
                🔷 XRP Ledger (XRP)
              </button>
            </div>
          </div>

          <form onSubmit={handleExecuteRamp} className="space-y-4">
            
            {/* Input field */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-[#171717]">
                  {mode === 'offramp' ? `Withdraw ${activeNet.currency}` : 'Pay Amount (NGN)'}
                </label>
                {mode === 'offramp' && (
                  <span className="text-[11px] text-[#7006B7] font-semibold cursor-pointer" onClick={() => setAmountInput('1.0')}>
                    Max: 1.000 {activeNet.currency}
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  type="number"
                  step="any"
                  placeholder={mode === 'offramp' ? '0.5' : '140000'}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-full bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg px-3 py-2.5 text-sm font-bold focus:outline-none focus:border-[#7006B7]"
                  required
                />
                <span className="absolute right-3 top-2.5 text-xs font-bold text-[#737373]">
                  {mode === 'offramp' ? activeNet.currency : 'NGN (₦)'}
                </span>
              </div>
            </div>

            {/* Estimated Output */}
            <div className="bg-[#FAF7FF] border border-[#DDD6FE] p-3 rounded-lg text-xs flex justify-between items-center">
              <span className="text-[#737373]">
                {mode === 'offramp' ? 'Credited to Nigerian Bank:' : `Receiving ${activeNet.currency}:`}
              </span>
              <span className="font-bold text-[#7006B7] text-sm">
                {mode === 'offramp' ? `₦${calculateOutput()}` : `${calculateOutput()} ${activeNet.currency}`}
              </span>
            </div>

            {/* Off-Ramp Bank Form */}
            {mode === 'offramp' ? (
              <div className="space-y-3 pt-1 border-t border-[#E5E5E5]">
                <div>
                  <label className="block text-xs font-semibold text-[#171717] mb-1">Destination Bank</label>
                  <select
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg px-2.5 py-2 text-xs font-semibold focus:outline-none focus:border-[#7006B7]"
                  >
                    {NIGERIAN_BANKS.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#171717] mb-1">Account Number (10 Digits)</label>
                  <input
                    type="text"
                    maxLength={10}
                    placeholder="e.g. 0123456789"
                    value={accountNumber}
                    onChange={(e) => handleAccountNumberChange(e.target.value)}
                    className="w-full bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg px-3 py-2 text-xs font-mono font-bold focus:outline-none focus:border-[#7006B7]"
                    required
                  />
                  {accountName && (
                    <span className="text-[11px] text-[#10B981] font-semibold block mt-1">
                      ✓ {accountName}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              /* On-Ramp Virtual Account Details */
              <div className="bg-[#F5F5F5] border border-[#E5E5E5] p-3 rounded-lg space-y-1.5 text-xs">
                <span className="font-semibold text-[#171717] block">Providus / YellowCard Instant Transfer</span>
                <p className="text-[11px] text-[#737373]">
                  Make a simple bank transfer from any Nigerian banking app. Crypto automatically settles to your connected wallet in ~15 seconds.
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={isProcessing}
              className="w-full bg-[#7006B7] hover:bg-[#8F0CD1] text-white py-3 rounded-lg text-sm font-bold transition-all shadow-md flex items-center justify-center gap-2"
            >
              {isProcessing ? (
                <span className="flex items-center gap-2 animate-pulse">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Routing via NIBSS Settlement...
                </span>
              ) : mode === 'offramp' ? (
                <>
                  <Zap className="w-4 h-4" />
                  Instant Withdraw to Bank (Off-Ramp)
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4" />
                  Pay with Bank Transfer (On-Ramp)
                </>
              )}
            </button>
          </form>

          {/* Success Receipt Card */}
          {successReceipt && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-xs space-y-2 animate-fade-in">
              <div className="flex items-center gap-1.5 text-emerald-800 font-bold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                {successReceipt.type === 'OFF_RAMP' ? 'Funds Dispatched to Bank!' : 'Crypto Deposited to Wallet!'}
              </div>
              <div className="flex justify-between text-[#737373]">
                <span>Settled Amount:</span>
                <span className="font-bold text-[#171717]">₦{successReceipt.fiatAmount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[#737373]">
                <span>NIBSS Reference:</span>
                <span className="font-mono text-[11px] text-[#171717]">{successReceipt.sessionRef}</span>
              </div>
            </div>
          )}
        </div>

        {/* Transactions & Settlement History */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-base font-bold text-[#171717]">Recent Fiat & Ramp Settlements</h2>
            <span className="text-xs text-[#737373]">{txs.length} total records</span>
          </div>

          <div className="space-y-3">
            {txs.map((tx) => (
              <div
                key={tx.id}
                className="bg-white border border-[#E5E5E5] rounded-xl p-4 hover:border-[#DDD6FE] transition-all"
              >
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-2">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${
                      tx.type === 'OFF_RAMP' ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    }`}>
                      {tx.type === 'OFF_RAMP' ? '↓' : '↑'}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[#171717]">
                          {tx.type === 'OFF_RAMP' ? 'Naira Bank Withdrawal' : 'Naira Crypto Purchase'}
                        </span>
                        <span className="font-mono text-xs text-[#737373]">({tx.id})</span>
                      </div>
                      <div className="text-xs text-[#737373]">
                        {tx.bankName} &bull; {tx.accountMask} ({tx.accountName})
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-sm font-bold text-[#171717]">
                      {tx.type === 'OFF_RAMP' ? '+' : '-'}₦{tx.fiatAmount.toLocaleString()}
                    </div>
                    <div className="text-xs text-[#7006B7] font-semibold">
                      {tx.cryptoAmount} {tx.cryptoSymbol}
                    </div>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-2 border-t border-[#E5E5E5] text-[11px] text-[#737373]">
                  <span>{tx.timestamp} &bull; Status: <strong className="text-emerald-700">{tx.status}</strong></span>
                  <a
                    href={`https://explorer.solana.com/tx/${tx.txHash}?cluster=devnet`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-[#7006B7] hover:underline flex items-center gap-1"
                  >
                    Hash: {tx.txHash.substring(0, 12)}...
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>

          {/* Partner Rails Disclaimer */}
          <div className="bg-[#FAF7FF] border border-[#DDD6FE] rounded-xl p-4 text-xs text-[#737373] flex flex-col sm:flex-row justify-between items-center gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#7006B7]" />
              <span>Integrated with African Liquidity Partners: <strong>YellowCard &bull; Kotani Pay &bull; NIBSS Instant</strong></span>
            </div>
            <span className="text-[11px] text-[#7006B7] font-semibold">Zero-Charge Bank Transfers</span>
          </div>

        </div>

      </div>

    </div>
  );
}
