const disabled = () => {
  throw new Error('XRPL is a non-MVP, disabled network. No wallet or escrow action was performed.');
};

export const xrplService = Object.freeze({
  prepare: disabled,
  submit: disabled,
  inspectStatus: disabled,
  verifyProof: disabled,
});
