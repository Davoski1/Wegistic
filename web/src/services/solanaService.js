const disabled = () => {
  throw new Error('Solana is the selected MVP target, but escrow is disabled until a reviewed program and wallet adapter exist. No action was performed.');
};

export const solanaService = Object.freeze({
  prepare: disabled,
  submit: disabled,
  inspectStatus: disabled,
  verifyProof: disabled,
});
