console.error(
  'Escrow deployment disabled: the previous demo script did not bind its generated proof to the XRPL escrow. No transaction was submitted.',
);
process.exitCode = 1;
