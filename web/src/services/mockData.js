// Wegistics Autonomous Agent & Protocol Mock State Store

export const initialOrders = [
  {
    id: "WEG-8941",
    network: "solana",
    itemTitle: "Sneakers (Nike Air Jordan 1)",
    amountNgn: 45000,
    cryptoAmount: 0.16,
    cryptoSymbol: "SOL",
    amountXrp: 32.5,
    deliveryFeeCrypto: 0.005,
    deliveryFeeXrp: 2.5,
    buyerPhone: "+234 812 345 6789",
    buyerAddress: "Lekki Phase 1, Admiralty Way, Lagos",
    merchantName: "KicksLagos Hub",
    merchantAddress: "7XqB5jYfXW7qY8e9kZ4mP3q2wE1rT6yU8iO9pSoL9",
    riderName: "Ibrahim S. (Yamaha MT-07)",
    sealLinked: true,
    sealSerial: "SEAL-SOL-0948",
    conditionHex: "A4F89BC93012EF44893CD78912AB457890123456789ABCDEF0123456789ABCDE",
    preimageSecret: "SECRET_HANDOVER_TOKEN_948",
    status: "IN_TRANSIT", // CREATED, ESCROW_LOCKED, IN_TRANSIT, DELIVERED_PENDING_SCAN, SETTLED
    escrowTxHash: "5KtPn8qR9eW2xY3zA4bC5dE6fG7hI8jK9mL0nO1pQ2rS3tU4vW5xY6z",
    finishTxHash: null,
    vaultCollateralCrypto: 0.18,
    vaultCollateralXrp: 35.0,
    etaMinutes: 12,
  }
];

export const initialVault = {
  totalStakedXrp: 12500,
  activeInTransitXrp: 1450,
  availableFloatXrp: 11050,
  earnedYieldXrp: 84.6,
  underwrittenDeliveriesCount: 412,
  activeRidersCount: 18,
};
