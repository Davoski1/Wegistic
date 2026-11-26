export const NETWORKS = {
  solana: {
    id: 'solana',
    name: 'Solana Devnet',
    shortName: 'Solana Devnet',
    currency: 'SOL',
    fiatRate: 280000, // ~NGN per SOL
    endpoint: 'https://api.devnet.solana.com',
    explorerTxUrl: (hash) => `https://explorer.solana.com/tx/${hash}?cluster=devnet`,
    explorerAccountUrl: (addr) => `https://explorer.solana.com/address/${addr}?cluster=devnet`,
    badgeColor: 'bg-[#14F195]/15 text-[#0FB670] border-[#14F195]/40',
    consensusTime: '400ms Sub-Second',
    icon: '🟣',
    defaultDeliveryFee: 0.005,
    sampleAddress: '7XqB5jYf...SoL9',
  },
  xrpl: {
    id: 'xrpl',
    name: 'XRP Ledger',
    shortName: 'XRPL Testnet',
    currency: 'XRP',
    fiatRate: 1400, // ~NGN per XRP
    endpoint: 'wss://s.altnet.rippletest.net:51233',
    explorerTxUrl: (hash) => `https://testnet.xrpl.org/transactions/${hash}`,
    explorerAccountUrl: (addr) => `https://testnet.xrpl.org/accounts/${addr}`,
    badgeColor: 'bg-[#F3E8FF] text-[#7006B7] border-[#DDD6FE]',
    consensusTime: '3.5s Finality',
    icon: '🔷',
    defaultDeliveryFee: 2.0,
    sampleAddress: 'rPT1Sjq2YGrBMTttX4GZHjKu9DYfzbpAYe',
  },
};

export const DEFAULT_NETWORK = 'solana';
