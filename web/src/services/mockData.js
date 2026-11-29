// Illustrative local prototype fixtures; never use as authoritative order or balance data.

export const initialOrders = [
  {
    id: 'WEG-8941',
    isDemo: true,
    network: 'solana',
    itemTitle: 'Sneakers (Nike Air Jordan 1)',
    amountNgn: 45000,
    cryptoAmount: 0.16,
    cryptoSymbol: 'SOL',
    amountXrp: 0.16,
    deliveryFeeCrypto: 0.005,
    deliveryFeeXrp: 0.005,
    buyerPhone: '+234 812 345 6789',
    buyerAddress: 'Lekki Phase 1, Admiralty Way, Lagos',
    merchantName: 'KicksLagos Hub',
    merchantAddress: '',
    riderName: 'Sample rider (not assigned)',
    sealLinked: false,
    sealSerial: null,
    status: 'CREATED',
    escrowTxHash: null,
    finishTxHash: null,
    vaultCollateralCrypto: 0.165,
    vaultCollateralXrp: 0.165,
    etaMinutes: null,
  },
];

export const initialVault = {
  totalStakedXrp: 12500,
  activeInTransitXrp: 1450,
  availableFloatXrp: 11050,
  earnedYieldXrp: 84.6,
  underwrittenDeliveriesCount: 412,
  activeRidersCount: 18,
};
